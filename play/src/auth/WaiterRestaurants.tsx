import type { WaiterRestaurant } from './api'

export function WaiterRestaurants({ onBack, onOpen }: { onBack: () => void; onOpen: (w: WaiterRestaurant) => void }) {
  return (
    <section className="auth-card">
      <h1>Рестораны</h1>
      <button type="button" onClick={onBack}>Назад</button>
    </section>
  )
}
