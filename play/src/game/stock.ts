import { level } from './map'

export const SHOP_ITEMS = [
  { id: 'table2', name: 'стол 2ка', art: 'table', w: 1, h: 1, coins: 15 },
  { id: 'table4', name: 'стол 4ка', art: 'tableLong', w: 2, h: 2, coins: 40 },
  { id: 'carpetS', name: 'Ковер маленький', art: 'carpetS', w: 2, h: 2, coins: 8 },
  { id: 'carpetL', name: 'Ковер большой', art: 'carpetL', w: 4, h: 3, coins: 25 },
] as const

export type ShopItemId = (typeof SHOP_ITEMS)[number]['id']
export type PlacedItem = { id: ShopItemId; col: number; row: number }

const KEY = 'puri-mini-stock'
const PLACE_KEY = 'puri-mini-placed'

function empty(): Record<ShopItemId, number> {
  return { table2: 0, table4: 0, carpetS: 0, carpetL: 0 }
}

export function itemOf(id: ShopItemId) {
  return SHOP_ITEMS.find((item) => item.id === id) ?? SHOP_ITEMS[0]
}

export function readStock(): Record<ShopItemId, number> {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw) as Partial<Record<ShopItemId, number>>
    return {
      table2: Math.max(0, Number(parsed.table2) || 0),
      table4: Math.max(0, Number(parsed.table4) || 0),
      carpetS: Math.max(0, Number(parsed.carpetS) || 0),
      carpetL: Math.max(0, Number(parsed.carpetL) || 0),
    }
  } catch {
    return empty()
  }
}

export function buyItem(id: ShopItemId) {
  const stock = readStock()
  stock[id] += 1
  localStorage.setItem(KEY, JSON.stringify(stock))
  return stock
}

export function readPlaced(): PlacedItem[] {
  try {
    const raw = localStorage.getItem(PLACE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as PlacedItem[]
    return Array.isArray(parsed) ? parsed.filter((item) => SHOP_ITEMS.some((shop) => shop.id === item.id)) : []
  } catch {
    return []
  }
}

function occupied(placed: PlacedItem[]) {
  const cells = new Set<string>()
  for (const object of level.objects) {
    for (let row = object.row; row < object.row + object.h; row += 1) {
      for (let col = object.col; col < object.col + object.w; col += 1) cells.add(`${col},${row}`)
    }
  }
  for (const seat of level.seats) cells.add(`${seat.col},${seat.row}`)
  for (const item of placed) {
    const shop = itemOf(item.id)
    for (let row = item.row; row < item.row + shop.h; row += 1) {
      for (let col = item.col; col < item.col + shop.w; col += 1) cells.add(`${col},${row}`)
    }
  }
  return cells
}

export function canPlace(id: ShopItemId, col: number, row: number, placed = readPlaced()) {
  const shop = itemOf(id)
  const taken = occupied(placed)
  for (let y = row; y < row + shop.h; y += 1) {
    for (let x = col; x < col + shop.w; x += 1) {
      if (level.cells[y]?.[x] !== '.') return false
      if (taken.has(`${x},${y}`)) return false
    }
  }
  return true
}

export function placeItem(id: ShopItemId, col: number, row: number) {
  const stock = readStock()
  const placed = readPlaced()
  if (stock[id] < 1 || !canPlace(id, col, row, placed)) return { stock, placed, ok: false }
  stock[id] -= 1
  placed.push({ id, col, row })
  localStorage.setItem(KEY, JSON.stringify(stock))
  localStorage.setItem(PLACE_KEY, JSON.stringify(placed))
  return { stock, placed, ok: true }
}
