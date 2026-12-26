export const TILE = 16

export const MAP_ROWS = [
  '########################',
  '#......................#',
  '#KKKKKK...........BBBBB#',
  '#KKKKKK...........BBBBB#',
  '#KKKKKK...........BBBBB#',
  '#......................#',
  '#......................#',
  '#......................#',
  '#.QQ..CRRC..QQ..CRRC...#',
  '#CQQC..RR..CQQC..RR....#',
  '#.....CRRC......CRRC...#',
  '#......................#',
  '#.....DDD..............#',
  '#......N...............#',
  '#..........++..........#',
  '#==========++==========#',
  '#======================#',
  '#=PPPPPPPPPPPPPPPPPPPP=#',
  '#=PPPPPPPPPPPPPPPPPPPP=#',
  '#======================#',
  'rrrrrrrrrrrrrrrrrrrrrrrr',
  'rZrrrrrrrrrrrrrrrrrrrrrr',
  'rZLrYrrrrrYrrrrrrrYrrYrr',
  '#======================#',
]

export const CARPETS = [
  { col: 1, row: 3, w: 4, h: 5, key: 'carpet45a' },
  { col: 7, row: 3, w: 3, h: 4, key: 'carpet34a' },
  { col: 12, row: 3, w: 4, h: 5, key: 'carpet45b' },
  { col: 18, row: 3, w: 3, h: 4, key: 'carpet34b' },
  { col: 20, row: 8, w: 2, h: 3, key: 'carpet23' },
] as const

export const PAINTINGS = [
  { col: 3, row: 0, w: 2, h: 1, key: 'painting2a' },
  { col: 8, row: 0, w: 2, h: 1, key: 'painting2b' },
  { col: 13, row: 0, w: 2, h: 1, key: 'painting2c' },
  { col: 18, row: 0, w: 2, h: 1, key: 'painting3a' },
] as const

export const LAMPS = [
  { col: 7, row: 0 },
  { col: 16, row: 0 },
  { col: 0, row: 3 },
  { col: 23, row: 3 },
  { col: 0, row: 12 },
  { col: 23, row: 12 },
] as const

export const POMEGRANATES = [
  { col: 3, row: 4 },
  { col: 8, row: 4 },
  { col: 14, row: 4 },
  { col: 19, row: 4 },
  { col: 4, row: 3 },
  { col: 10, row: 12 },
] as const

export type MapKind = 'wall' | 'kitchen' | 'bar' | 'table' | 'desk' | 'npc'

export type MapObject = {
  kind: MapKind
  col: number
  row: number
  w: number
  h: number
  large: boolean
}

export type Level = {
  width: number
  height: number
  cells: string[][]
  spawn: { col: number; row: number }
  objects: MapObject[]
  seats: { col: number; row: number; table: number }[]
  parking: { col: number; row: number }[]
  kitchenSpot: { col: number; row: number }
  grillSpot: { col: number; row: number }
  barSpot: { col: number; row: number }
  doors: { col: number; row: number }[]
  trees: { col: number; row: number }[]
  light: { col: number; row: number }
  roadRow: number
}

function kindOf(letter: string): MapKind | null {
  if (letter === '#') return 'wall'
  if (letter === 'K') return 'kitchen'
  if (letter === 'B') return 'bar'
  if (letter === 'Q' || letter === 'R') return 'table'
  if (letter === 'D') return 'desk'
  if (letter === 'N') return 'npc'
  return null
}

export function isWalkable(cell: string | undefined) {
  return cell === '.' || cell === '+' || cell === 'C' || cell === 'P' || cell === '=' || cell === 'Z'
}

export function findPath(
  cells: string[][],
  from: { col: number; row: number },
  to: { col: number; row: number },
) {
  const height = cells.length
  const width = cells[0]?.length ?? 0
  const walkable = (col: number, row: number) => isWalkable(cells[row]?.[col])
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
      if (col < 0 || row < 0 || col >= width || row >= height) continue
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

export function parseMap(rows: readonly string[]): Level {
  const height = rows.length
  const width = rows[0]?.length ?? 0
  if (rows.some((row) => row.length !== width)) {
    throw new Error('map rows differ in length')
  }
  const cells = rows.map((row) => row.split(''))
  const seen = Array.from({ length: height }, () => Array<boolean>(width).fill(false))
  const objects: MapObject[] = []

  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const letter = cells[row]?.[col] ?? ''
      const kind = kindOf(letter)
      if (!kind || seen[row]?.[col]) continue
      if (letter === '#') {
        seen[row]![col] = true
        objects.push({ kind, col, row, w: 1, h: 1, large: false })
        continue
      }
      const stack = [[col, row]]
      const tiles: { col: number; row: number }[] = []
      seen[row]![col] = true
      while (stack.length > 0) {
        const next = stack.pop()
        if (!next) break
        const [currentCol, currentRow] = next
        tiles.push({ col: currentCol, row: currentRow })
        const neighbors = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]
        for (const [dc, dr] of neighbors) {
          const nextCol = currentCol + dc
          const nextRow = currentRow + dr
          if (nextCol < 0 || nextRow < 0 || nextCol >= width || nextRow >= height) continue
          if (seen[nextRow]?.[nextCol]) continue
          if (cells[nextRow]?.[nextCol] !== letter) continue
          seen[nextRow]![nextCol] = true
          stack.push([nextCol, nextRow])
        }
      }
      const minCol = Math.min(...tiles.map((tile) => tile.col))
      const maxCol = Math.max(...tiles.map((tile) => tile.col))
      const minRow = Math.min(...tiles.map((tile) => tile.row))
      const maxRow = Math.max(...tiles.map((tile) => tile.row))
      const w = maxCol - minCol + 1
      const h = maxRow - minRow + 1
      if (tiles.length !== w * h) throw new Error(`map shape ${letter} is not a rectangle`)
      objects.push({ kind, col: minCol, row: minRow, w, h, large: letter === 'R' })
    }
  }

  let spawn: { col: number; row: number } | null = null
  const parking: { col: number; row: number }[] = []
  const seats: { col: number; row: number; table: number }[] = []
  const doors: { col: number; row: number }[] = []
  const trees: { col: number; row: number }[] = []
  let light: { col: number; row: number } | null = null
  let roadRow = -1
  const tables = objects.filter((object) => object.kind === 'table')
  const parked = Array.from({ length: height }, () => Array<boolean>(width).fill(false))
  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const cell = cells[row]?.[col]
      if (cell === '+') {
        doors.push({ col, row })
        if (!spawn) spawn = { col, row }
      }
      if (cell === 'Y') trees.push({ col, row })
      if (cell === 'L') light = { col, row }
      if (cell === 'r' && roadRow < 0) roadRow = row
      if (cell === 'P' && !parked[row]?.[col]) {
        if (cells[row - 1]?.[col] === 'P') {
          parked[row]![col] = true
          continue
        }
        if (cells[row]?.[col + 1] !== 'P') throw new Error('parking bay must be 2 tiles wide')
        parked[row]![col] = true
        parked[row]![col + 1] = true
        parking.push({ col, row })
      }
      if (cell !== 'C') continue
      const table = tables.findIndex((object) => (
        (col === object.col - 1 || col === object.col + object.w)
        && row >= object.row && row < object.row + object.h
      ))
      if (table >= 0) seats.push({ col, row, table })
    }
  }
  if (!spawn) throw new Error('map has no entrance')
  if (parking.length !== 10) throw new Error('map needs 10 parking spots')
  if (trees.length !== 4) throw new Error('map needs 4 trees')
  if (!light) throw new Error('map needs 1 traffic light')
  if (roadRow < 0) throw new Error('map needs a road')

  const kitchen = objects.find((object) => object.kind === 'kitchen')
  const bar = objects.find((object) => object.kind === 'bar')
  if (!kitchen || !bar) throw new Error('map needs kitchen and bar')
  if (kitchen.w * kitchen.h <= bar.w * bar.h) throw new Error('kitchen must be larger than bar')
  if (doors.length !== 4) throw new Error('map needs a 2x2 entrance door')
  if (PAINTINGS.length !== 4) throw new Error('map needs 4 wall paintings')
  if (tables.filter((table) => table.large).length !== 2 || tables.filter((table) => !table.large).length !== 2) {
    throw new Error('hall needs 2 rectangular tables and 2 square tables')
  }
  for (const table of tables) {
    const tableSeats = seats.filter((seat) => seat.table === tables.indexOf(table))
    if (tableSeats.length !== (table.large ? 4 : 2)) throw new Error('table seat count is wrong')
    if (tableSeats.some((seat) => seat.col !== table.col - 1 && seat.col !== table.col + table.w)) {
      throw new Error('seats must be west or east of the table')
    }
  }
  for (const seat of seats) {
    if (findPath(cells, spawn, seat).length === 0 && (seat.col !== spawn.col || seat.row !== spawn.row)) {
      throw new Error('seat is unreachable from the door')
    }
  }
  const parkWalk = parking[0] ? { col: parking[0].col, row: parking[0].row - 1 } : null
  if (!parkWalk || findPath(cells, parkWalk, spawn).length === 0) {
    throw new Error('guests cannot walk from parking to the door')
  }

  return {
    width,
    height,
    cells,
    spawn,
    objects,
    seats,
    parking,
    kitchenSpot: { col: kitchen.col + kitchen.w - 1, row: kitchen.row + kitchen.h + 1 },
    grillSpot: { col: kitchen.col + 1, row: kitchen.row + kitchen.h + 1 },
    barSpot: { col: bar.col + 1, row: bar.row + bar.h + 1 },
    doors,
    trees,
    light,
    roadRow,
  }
}

export const level = parseMap(MAP_ROWS)
