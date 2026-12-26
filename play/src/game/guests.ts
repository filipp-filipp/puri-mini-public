import Phaser from 'phaser'
import { TILE, isWalkable, level } from './map'
import type { Dir } from './uiState'

const GUEST_SPEED = 23
const TINTS = [0xf2c6a0, 0x9ec4f0, 0xf0a0a8, 0xb7e0a8, 0xf0d48a, 0xc9b6f0]
const SIT_MS = 5000

export type Guest = {
  sprite: Phaser.GameObjects.Sprite
  path: { col: number; row: number }[]
  step: number
  seated: boolean
  leaving: boolean
  sitUntil: number
  seat: number
  face: Dir
  touching: boolean
  active: boolean
  party: number
  plates: Phaser.GameObjects.Image[]
}

export type Seat = { col: number; row: number; table: number; face: Dir }

export type Party = {
  id: number
  size: number
  carSpot: { col: number; row: number }
  seatedAt: number
  done: boolean
}

export function walkPose(dir: Dir, now: number, moving: boolean, _waiter = true) {
  const row = dir === 'down' ? 0 : dir === 'up' ? 1 : 2
  const step = moving ? Math.floor(now / 120) % 4 : 0
  return { frame: row * 4 + step, flip: dir === 'left' }
}

export function sitPose(dir: Dir) {
  if (dir === 'left') return { frame: 8, flip: false }
  if (dir === 'right') return { frame: 12, flip: false }
  const row = dir === 'down' ? 0 : 1
  return { frame: row * 4, flip: false }
}

if (sitPose('left').frame !== 8 || sitPose('right').frame !== 12) throw new Error('sit facing')

export function chairFrame(dir: Dir) {
  if (dir === 'down') return 0
  if (dir === 'up') return 1
  if (dir === 'left') return 2
  return 3
}

function walkable(col: number, row: number) {
  return isWalkable(level.cells[row]?.[col])
}

function feet(col: number, row: number) {
  return { x: col * TILE + TILE / 2, y: row * TILE + TILE }
}

function cellOf(sprite: Phaser.GameObjects.Sprite) {
  return {
    col: Math.max(0, Math.min(level.width - 1, Math.floor(sprite.x / TILE))),
    row: Math.max(0, Math.min(level.height - 1, Math.floor((sprite.y - 1) / TILE))),
  }
}

function faceFor(seat: { col: number; row: number; table: number }): Dir {
  const table = level.objects.filter((object) => object.kind === 'table')[seat.table]
  if (!table) return 'up'
  if (seat.col < table.col) return 'right'
  return 'left'
}

export function chairPoint(seat: { col: number; row: number; table: number }) {
  const table = level.objects.filter((object) => object.kind === 'table')[seat.table]
  const face = faceFor(seat)
  if (!table) return { x: seat.col * TILE + TILE / 2, y: seat.row * TILE + TILE, face }
  const y = table.h <= 2
    ? (table.row + table.h / 2) * TILE + 10
    : seat.row * TILE + TILE / 2 + 10
  if (face === 'right') return { x: table.col * TILE - 10, y, face }
  return { x: (table.col + table.w) * TILE + 10, y, face }
}

function seats(): Seat[] {
  return level.seats.map((seat) => ({ ...seat, face: faceFor(seat) }))
}

function pathBetween(from: { col: number; row: number }, to: { col: number; row: number }) {
  if (!walkable(from.col, from.row) || !walkable(to.col, to.row)) return []
  const key = (col: number, row: number) => `${col},${row}`
  const queue = [from]
  const prev = new Map<string, string | null>([[key(from.col, from.row), null]])
  while (queue.length > 0) {
    const current = queue.shift()
    if (!current) break
    if (current.col === to.col && current.row === to.row) break
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const col = current.col + dc
      const row = current.row + dr
      const id = key(col, row)
      if (!walkable(col, row) || prev.has(id)) continue
      prev.set(id, key(current.col, current.row))
      queue.push({ col, row })
    }
  }
  const end = key(to.col, to.row)
  if (!prev.has(end)) return []
  const path: { col: number; row: number }[] = []
  let cursor: string | null = end
  while (cursor) {
    const [col, row] = cursor.split(',').map(Number)
    path.push({ col: col ?? 0, row: row ?? 0 })
    cursor = prev.get(cursor) ?? null
  }
  path.reverse()
  return path.slice(1)
}

function makeGuest(scene: Phaser.Scene, index: number): Guest {
  const sprite = scene.add.sprite(0, 0, 'waiter', 0)
  sprite.setOrigin(0.5, 1)
  sprite.setDisplaySize(22, 34)
  sprite.setVisible(false)
  sprite.setTint(TINTS[index % TINTS.length] ?? 0xf2c6a0)
  return {
    sprite,
    path: [],
    step: 0,
    seated: false,
    leaving: false,
    sitUntil: 0,
    seat: -1,
    face: 'up',
    touching: false,
    active: false,
    party: -1,
    plates: [],
  }
}

function clearPlates(guest: Guest) {
  for (const plate of guest.plates) plate.destroy()
  guest.plates = []
}

function showPlates(scene: Phaser.Scene, guest: Guest) {
  if (guest.plates.length > 0) return
  const seat = level.seats[guest.seat]
  const table = seat ? level.objects.filter((o) => o.kind === 'table')[seat.table] : null
  const plateCount = table && table.large ? 4 : 2
  const towardX = guest.face === 'left' ? -8 : guest.face === 'right' ? 8 : 0
  const towardY = guest.face === 'up' ? -10 : guest.face === 'down' ? 2 : -6
  for (let i = 0; i < plateCount; i += 1) {
    const offsetX = (i % 2 === 0 ? -4 : 4)
    const offsetY = (i < 2 ? -3 : 3)
    const plate = scene.add.image(
      guest.sprite.x + towardX + offsetX,
      guest.sprite.y + towardY + offsetY,
      'food',
      i % 4
    )
    plate.setDisplaySize(8, 8)
    plate.setDepth(guest.sprite.y + 2)
    plate.setAlpha(0)
    scene.tweens.add({ targets: plate, alpha: 1, duration: 180, delay: i * 80 })
    guest.plates.push(plate)
  }
}

function freeSeatIndexes(guests: Guest[], all: Seat[]) {
  const taken = new Set(guests.filter((guest) => guest.active && guest.seat >= 0).map((guest) => guest.seat))
  return all.map((_, index) => index).filter((index) => !taken.has(index))
}

export function pickSeats(guests: Guest[], all: Seat[], size: number) {
  const free = freeSeatIndexes(guests, all)
  const byTable = new Map<number, number[]>()
  for (const index of free) {
    const table = all[index]?.table ?? -1
    const list = byTable.get(table) ?? []
    list.push(index)
    byTable.set(table, list)
  }
  const tables = [...byTable.entries()]
    .filter(([table, list]) => list.length === all.filter((seat) => seat.table === table).length && list.length >= size)
    .map(([, list]) => list)
    .sort((left, right) => left.length - right.length)
  const fit = tables[0]
  return fit ? fit.slice(0, size) : []
}

export function createCrowd(scene: Phaser.Scene) {
  return {
    guests: Array.from({ length: 16 }, (_, index) => makeGuest(scene, index)),
    seats: seats(),
    parties: [] as Party[],
    nextParty: 1,
  }
}

export function startParty(
  crowd: ReturnType<typeof createCrowd>,
  size: number,
  carSpot: { col: number; row: number },
) {
  const chosen = pickSeats(crowd.guests, crowd.seats, size)
  if (chosen.length < size) return null
  const freeGuests = crowd.guests.filter((guest) => !guest.active).slice(0, size)
  if (freeGuests.length < size) return null
  const party: Party = { id: crowd.nextParty, size, carSpot, seatedAt: 0, done: false }
  crowd.nextParty += 1
  crowd.parties.push(party)
  freeGuests.forEach((guest, index) => {
    const seatIndex = chosen[index] ?? -1
    const seat = crowd.seats[seatIndex]
    const start = feet(carSpot.col, carSpot.row)
    guest.active = true
    guest.party = party.id
    guest.seat = seatIndex
    guest.seated = false
    guest.leaving = false
    guest.sitUntil = 0
    guest.sprite.setVisible(true)
    guest.sprite.setTexture('waiter', 0)
    guest.sprite.setDisplaySize(22, 34)
    guest.sprite.setPosition(start.x, start.y)
    clearPlates(guest)
    guest.face = seat?.face ?? 'up'
    guest.path = seat ? pathBetween(carSpot, { col: seat.col, row: seat.row }) : []
    guest.step = 0
  })
  return party
}

export function updateCrowd(crowd: ReturnType<typeof createCrowd>, now: number, dt: number) {
  const travel = GUEST_SPEED * (Math.min(dt, 50) / 1000)
  for (const party of crowd.parties) {
    const members = crowd.guests.filter((guest) => guest.party === party.id && guest.active)
    if (members.length > 0 && members.every((guest) => guest.seated) && party.seatedAt === 0) {
      party.seatedAt = now
      for (const guest of members) guest.sitUntil = now + SIT_MS
    }
    if (party.seatedAt > 0 && now >= party.seatedAt + SIT_MS) {
      for (const guest of members) {
        if (!guest.leaving) {
          guest.seated = false
          guest.leaving = true
          guest.seat = -1
          clearPlates(guest)
          guest.sprite.setTexture('waiter', 0)
          guest.sprite.setDisplaySize(22, 34)
          guest.path = pathBetween(cellOf(guest.sprite), party.carSpot)
          guest.step = 0
        }
      }
    }
  }

  for (const guest of crowd.guests) {
    if (!guest.active) continue
    if (guest.seated) {
      const seat = crowd.seats[guest.seat]
      if (seat) {
        const point = chairPoint(seat)
        guest.sprite.setPosition(point.x, point.y)
        guest.face = point.face
      }
      const pose = sitPose(guest.face)
      guest.sprite.setTexture('sit', pose.frame)
      guest.sprite.setDisplaySize(22, 28)
      guest.sprite.setFlipX(pose.flip)
      guest.sprite.setDepth(guest.sprite.y + 1)
      showPlates(guest.sprite.scene, guest)
      continue
    }
    const target = guest.path[guest.step]
    if (!target) {
      if (guest.leaving) {
        guest.active = false
        guest.sprite.setVisible(false)
        guest.party = -1
        clearPlates(guest)
      } else if (guest.seat >= 0) {
        const seat = crowd.seats[guest.seat]
        if (seat) {
          const point = chairPoint(seat)
          guest.sprite.setPosition(point.x, point.y)
          guest.face = point.face
        }
        guest.seated = true
      }
      guest.sprite.setDepth(guest.sprite.y)
      continue
    }
    const goal = feet(target.col, target.row)
    const dx = goal.x - guest.sprite.x
    const dy = goal.y - guest.sprite.y
    const dist = Math.hypot(dx, dy)
    if (dist < 2) {
      guest.sprite.setPosition(goal.x, goal.y)
      guest.step += 1
      continue
    }
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
    const move = Math.min(travel, dist)
    guest.sprite.x += (dx / dist) * move
    guest.sprite.y += (dy / dist) * move
    const pose = walkPose(dir, now, true, true)
    guest.sprite.setTexture('waiter', pose.frame)
    guest.sprite.setDisplaySize(22, 34)
    guest.sprite.setFlipX(pose.flip)
    guest.sprite.setDepth(guest.sprite.y)
  }

  for (const party of crowd.parties) {
    const still = crowd.guests.some((guest) => guest.party === party.id && guest.active)
    if (!still) party.done = true
  }
  crowd.parties = crowd.parties.filter((party) => !party.done)
}

export function seatedCount(crowd: ReturnType<typeof createCrowd>) {
  return crowd.guests.filter((guest) => guest.active && guest.seated).length
}
