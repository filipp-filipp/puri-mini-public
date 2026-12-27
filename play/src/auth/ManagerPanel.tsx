import type { PublicUser } from './types'

export function ManagerPanel({ user, onOpenRestaurants }: { user: PublicUser; onOpenRestaurants: () => void }) {
  return (
    <section className="auth-card">
      <h1>Кабинет управляющего</h1>
      <p>{user.name}</p>
      <button type="button" onClick={onOpenRestaurants}>Список ресторанов</button>
    </section>
  )
}
