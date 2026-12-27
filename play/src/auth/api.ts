import type { PublicUser, SessionStep } from './types'

export type WaiterRestaurant = {
  id: string
  login: string
  name: string
  status: 'pending' | 'active' | 'blocked'
  restaurantId: string
  restaurantName: string
  nickname: string | null
  sex: 'male' | 'female' | null
  xp: number
  coins: number
}

export type StaffCard = {
  id: string
  login: string
  name: string
  role: 'waiter' | 'manager' | 'owner'
  status: 'pending' | 'active' | 'blocked'
  restaurantName: string
  xp: number
  coins: number
  characterId: string | null
  nickname: string | null
}

export type AuthPayload = {
  user?: PublicUser
  step?: SessionStep
  activatedNow?: boolean
  error?: string
  password?: string
  ok?: boolean
  balance?: number
  restaurant?: { id: string; name: string }
  restaurants?: { id: string; name: string }[]
  employees?: StaffCard[]
  waiters?: WaiterRestaurant[]
  waiter?: WaiterRestaurant
  prices?: { priceKey: string; amount: number }[]
  rules?: { furnitureSalePercent: number; kitchenSellable: boolean; barSellable: boolean }
  entries?: { id: string; actorLogin: string | null; targetLogin: string | null; action: string; createdAt: string }[]
}

export async function api(path: string, body?: unknown, idempotencyKey?: string): Promise<AuthPayload & { status: number }> {
  const headers: Record<string, string> = {}
  if (body) headers['content-type'] = 'application/json'
  if (body && (path.startsWith('/api/owner/') || path.startsWith('/api/manage/') || path.startsWith('/api/shift/'))) {
    headers['idempotency-key'] = idempotencyKey ?? crypto.randomUUID()
  }
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers,
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
  })
  const payload = (await response.json()) as AuthPayload
  return { ...payload, status: response.status }
}
