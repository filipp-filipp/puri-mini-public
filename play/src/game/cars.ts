import Phaser from 'phaser'
import { TILE, level } from './map'
import { startParty, type createCrowd } from './guests'

const CAR_SPEED = 26
const GAP = 34
const PARK_WAIT_MS = 4500

type CarState = 'lane' | 'enter' | 'parked' | 'waiting' | 'reverse' | 'leave'

type Car = {
  sprite: Phaser.GameObjects.Sprite
  spot: number
  party: number
  state: CarState
  guests: number
  fromLeft: boolean
  waitUntil: number
}

function bayCenter(col: number, row: number) {
  return { x: (col + 1) * TILE, y: (row + 1) * TILE }
}

function laneY(goingRight: boolean) {
  return (level.roadRow + (goingRight ? 1 : 0)) * TILE + TILE / 2
}

export function createCars() {
  return {
    cars: [] as Car[],
    nextSpawn: 800,
    spots: level.parking,
    nextKind: 0,
  }
}

function freeSpot(state: ReturnType<typeof createCars>, fromLeft: boolean, fromX: number) {
  const used = new Set(state.cars.map((car) => car.spot))
  const open = state.spots
    .map((spot, index) => ({ index, x: bayCenter(spot.col, spot.row).x }))
    .filter((spot) => !used.has(spot.index))
  const ahead = open.filter((spot) => (fromLeft ? spot.x >= fromX + 8 : spot.x <= fromX - 8))
  const pool = ahead.length > 0 ? ahead : open
  if (pool.length === 0) return -1
  pool.sort((left, right) => (fromLeft ? left.x - right.x : right.x - left.x))
  return pool[0]?.index ?? -1
}

function near(car: Car, cars: Car[], x: number, y: number, radius: number) {
  return cars.some((other) => other !== car && other.sprite.active && Math.hypot(other.sprite.x - x, other.sprite.y - y) < radius)
}

function blockedOnLane(car: Car, cars: Car[], x: number) {
  return cars.some((other) => {
    if (other === car || !other.sprite.active) return false
    if (Math.abs(other.sprite.y - car.sprite.y) > 12) return false
    const dx = other.sprite.x - car.sprite.x
    if (x > car.sprite.x && dx > 0 && dx < GAP) return true
    if (x < car.sprite.x && dx < 0 && dx > -GAP) return true
    return false
  })
}

function moveToward(car: Car, x: number, y: number, travel: number, blocked: boolean) {
  const dx = x - car.sprite.x
  const dy = y - car.sprite.y
  const dist = Math.hypot(dx, dy)
  if (dist < 1.5) {
    car.sprite.setPosition(x, y)
    return true
  }
  if (blocked) return false
  const step = Math.min(travel, dist)
  car.sprite.setPosition(car.sprite.x + (dx / dist) * step, car.sprite.y + (dy / dist) * step)
  return false
}

function face(sprite: Phaser.GameObjects.Sprite, angle: number) {
  sprite.setAngle(angle)
}

export function updateCars(
  scene: Phaser.Scene,
  state: ReturnType<typeof createCars>,
  crowd: ReturnType<typeof createCrowd>,
  now: number,
  dt: number,
) {
  if (now >= state.nextSpawn) {
    const fromLeft = state.nextKind % 2 === 0
    const spawnX = fromLeft ? TILE : (level.width - 2) * TILE
    const spawnY = laneY(fromLeft)
    const spot = freeSpot(state, fromLeft, spawnX)
    const busy = state.cars.some((car) => Math.hypot(car.sprite.x - spawnX, car.sprite.y - spawnY) < GAP)
    if (spot >= 0 && !busy && state.cars.length < 8) {
      const kind = state.nextKind % 10
      state.nextKind += 1
      const sprite = scene.add.sprite(spawnX, spawnY, `car${kind}`)
      sprite.setDisplaySize(16, 28)
      sprite.setDepth(sprite.y)
      face(sprite, fromLeft ? 90 : -90)
      state.cars.push({
        sprite,
        spot,
        party: -1,
        state: 'lane',
        guests: 2 + Math.floor(Math.random() * 3),
        fromLeft,
        waitUntil: 0,
      })
      state.nextSpawn = now + 3200
    } else {
      state.nextSpawn = now + 700
    }
  }

  const travel = CAR_SPEED * (Math.min(dt, 50) / 1000)
  for (const car of state.cars) {
    const spot = state.spots[car.spot]
    if (!spot) continue
    const bay = bayCenter(spot.col, spot.row)
    const lane = laneY(car.fromLeft)
    const heading = car.fromLeft ? 90 : -90
    if (car.state === 'lane') {
      face(car.sprite, heading)
      const arrived = moveToward(car, bay.x, lane, travel, blockedOnLane(car, state.cars, bay.x))
      const mouthBusy = state.cars.some((other) => other !== car && other.spot === car.spot)
        || near(car, state.cars, bay.x, (bay.y + lane) / 2, 20)
      if (arrived && !mouthBusy) car.state = 'enter'
    } else if (car.state === 'enter') {
      face(car.sprite, 0)
      if (moveToward(car, bay.x, bay.y, travel, near(car, state.cars, bay.x, bay.y, 18))) car.state = 'parked'
    } else if (car.state === 'parked') {
      face(car.sprite, 0)
      car.sprite.setPosition(bay.x, bay.y)
      const party = startParty(crowd, car.guests, { col: spot.col, row: spot.row })
      car.waitUntil = now + PARK_WAIT_MS
      car.party = party ? party.id : -1
      car.state = 'waiting'
    } else if (car.state === 'waiting') {
      face(car.sprite, 0)
      car.sprite.setPosition(bay.x, bay.y)
      const party = crowd.parties.find((item) => item.id === car.party)
      if (car.party >= 0 && !party) car.state = 'reverse'
      if (car.party < 0 && now >= car.waitUntil) car.state = 'reverse'
    } else if (car.state === 'reverse') {
      face(car.sprite, 180)
      const laneBusy = blockedOnLane(car, state.cars, bay.x) || near(car, state.cars, bay.x, lane, 22)
      if (moveToward(car, bay.x, lane, travel, laneBusy)) car.state = 'leave'
    } else {
      const leaveX = car.fromLeft ? (level.width - 1) * TILE : TILE
      face(car.sprite, heading)
      if (moveToward(car, leaveX, lane, travel, blockedOnLane(car, state.cars, leaveX))) {
        car.sprite.destroy()
        car.spot = -1
      }
    }
    if (car.sprite.active) car.sprite.setDepth(car.sprite.y + 8)
  }
  state.cars = state.cars.filter((car) => car.spot >= 0)
}

if (bayCenter(2, 17).x !== 48 || bayCenter(2, 17).y !== 288) {
  throw new Error('parking bay center is off the map bay')
}
