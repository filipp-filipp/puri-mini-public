export type Role = 'waiter' | 'manager' | 'owner'
export type Sex = 'male' | 'female'
export type SessionStep = 'character' | 'nickname' | 'restaurant' | 'office' | 'blocked'

export type PublicUser = {
  id: string
  login: string
  name: string
  role: Role
  status: 'pending' | 'active' | 'blocked'
  restaurant: { id: string; name: string }
  telegramBound: boolean
  character: { sex: Sex; nickname: string | null } | null
}
