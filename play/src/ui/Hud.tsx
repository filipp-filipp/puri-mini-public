import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { api } from '../auth/api'
import { PrimerPanel } from '../auth/PrimerPanel'
import { art } from '../assets/manifest'
import { setJoystick, setModal, uiState } from '../game/uiState'
import type { Dir, ModalName } from '../game/uiState'
import { startChiptune } from '../game/music'
import { buyItem, readStock, SHOP_ITEMS, type ShopItemId } from '../game/stock'
import type { TaskPlace } from '../game/uiState'

const ITEM_ART = {
  table: art.table.url,
  tableLong: art.tableLong.url,
  carpetS: art.carpetSmall.url,
  carpetL: art.carpetLarge.url,
}

const PLACE_HINT: Record<TaskPlace, string> = {
  table: 'Подойдите к столу',
  kitchen: 'Подойдите к кухне',
  bar: 'Подойдите к бару',
  hall: 'Будьте в зале',
}

function fromWho(role: string) {
  return role === 'owner' ? 'Задание от Владельца' : 'Задание от управляющего'
}

function open(modal: ModalName) {
  setModal(modal)
}

export function TopBar({
  modal,
  onOpen,
}: {
  modal: ModalName | null
  onOpen: (modal: ModalName) => void
}) {
  return (
    <header className="topbar">
      <button type="button" data-panel="storage" disabled={modal !== null} onClick={() => onOpen('storage')}>
        Склад
      </button>
      <button type="button" data-panel="shop" disabled={modal !== null} onClick={() => onOpen('shop')}>
        Магазин
      </button>
      <button type="button" data-panel="settings" disabled={modal !== null} onClick={() => onOpen('settings')}>
        Настройки
      </button>
      <button type="button" data-panel="primer" disabled={modal !== null} onClick={() => onOpen('primer')}>
        Рабочий букварь
      </button>
    </header>
  )
}

export function StageControls({
  modal,
  nearManager,
  onOpen,
  onClose,
}: {
  modal: ModalName | null
  nearManager: boolean
  onOpen: (modal: ModalName) => void
  onClose: () => void
}) {
  return (
    <>
      {nearManager && modal === null ? (
        <button type="button" className="interact" data-panel="tasks" onClick={() => onOpen('tasks')}>
          Взять задание
        </button>
      ) : null}
      {modal === null ? <Joystick /> : null}
      {modal ? <Window name={modal} onClose={onClose} /> : null}
    </>
  )
}

export function useHudState() {
  const [modal, setOpen] = useState<ModalName | null>(null)
  const [nearManager, setNear] = useState(false)
  const near = useRef(false)

  useEffect(() => {
    let frame = 0
    const tick = () => {
      if (uiState.nearManager !== near.current) {
        near.current = uiState.nearManager
        setNear(uiState.nearManager)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  return {
    modal,
    nearManager,
    onOpen: (name: ModalName) => {
      open(name)
      setOpen(name)
    },
    onClose: () => {
      setModal(null)
      setOpen(null)
    },
  }
}

function Joystick() {
  const [active, setActive] = useState(false)
  const [dir, setDir] = useState<Dir | null>(null)
  const [spot, setSpot] = useState({ x: 0, y: 0 })
  const origin = useRef({ x: 0, y: 0 })
  const dragging = useRef(false)

  function aim(event: PointerEvent<HTMLDivElement>) {
    const dx = event.clientX - origin.current.x
    const dy = event.clientY - origin.current.y
    if (Math.hypot(dx, dy) < 16) {
      setDir(null)
      setJoystick(null)
      return
    }
    const next: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
    setDir(next)
    setJoystick(next)
  }

  function release() {
    setActive(false)
    setDir(null)
    setJoystick(null)
  }

  const shift = dir === 'left' ? '-28px, 0' : dir === 'right' ? '28px, 0' : dir === 'up' ? '0, -28px' : dir === 'down' ? '0, 28px' : '0, 0'

  return (
    <div
      className="control-pad"
      aria-label="Управление официантом"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        const rect = event.currentTarget.getBoundingClientRect()
        origin.current = { x: event.clientX, y: event.clientY }
        setSpot({ x: event.clientX - rect.left, y: event.clientY - rect.top })
        dragging.current = true
        setActive(true)
        startChiptune()
        aim(event)
      }}
      onPointerMove={(event) => {
        if (!dragging.current) return
        aim(event)
      }}
      onPointerUp={() => {
        dragging.current = false
        release()
      }}
      onPointerCancel={() => {
        dragging.current = false
        release()
      }}
    >
      {active ? (
        <div className="joystick" data-dir={dir ?? 'none'} style={{ left: spot.x, top: spot.y }}>
          <span className="knob" style={{ transform: `translate(${shift})` }} />
        </div>
      ) : null}
    </div>
  )
}

function Window({ name, onClose }: { name: ModalName; onClose: () => void }) {
  return (
    <div className="modal" role="dialog" aria-modal="true" data-window={name}>
      <div className="window">
        {name === 'tasks' ? <Tasks /> : null}
        {name === 'storage' ? <Storage onClose={onClose} /> : null}
        {name === 'shop' ? <Shop /> : null}
        {name === 'settings' ? <Settings /> : null}
        {name === 'primer' ? <PrimerPanel canAdd={false} /> : null}
        <button type="button" data-close onClick={onClose}>
          Закрыть
        </button>
      </div>
    </div>
  )
}

function Tasks() {
  const [tasks, setTasks] = useState<{ id: string; title: string; details: string; xpReward: number; coinReward: number; place: TaskPlace; authorRole: string; myStatus: string | null }[]>([])
  const [message, setMessage] = useState('Загрузка заданий...')

  async function reload() {
    const result = await api('/api/shift/tasks')
    const payload = result as { tasks?: typeof tasks; error?: string }
    if (payload.tasks) {
      setTasks(payload.tasks)
      setMessage(payload.tasks.length === 0 ? 'Заданий пока нет.' : '')
    } else setMessage('Задания не открылись.')
  }

  useEffect(() => {
    void reload()
  }, [])

  async function submit(task: (typeof tasks)[number]) {
    if (!uiState.nearSpot[task.place]) {
      setMessage(PLACE_HINT[task.place])
      return
    }
    const result = await api(`/api/shift/tasks/${task.id}/submit`, { note: 'Выполнено в зале' })
    setMessage(result.error ? 'Сдать задание не получилось.' : 'Выполнение отправлено на проверку.')
    await reload()
  }

  return (
    <>
      <h2>Задания</h2>
      {message ? <p>{message}</p> : null}
      <ol>
        {tasks.map((task) => (
          <li key={task.id}>
            <strong>{fromWho(task.authorRole)}</strong>
            <div>{task.title}. {task.details}</div>
            <div>Награда: {task.coinReward} монет, {task.xpReward} звёзд</div>
            {task.myStatus === 'confirmed' ? <p>Награда уже получена.</p> : null}
            {task.myStatus === 'pending' ? <p>Ждёт проверки.</p> : null}
            {task.myStatus === 'rejected' ? <p>Отклонено.</p> : null}
            {!task.myStatus ? (
              <button type="button" onClick={() => void submit(task)}>Подтвердить выполнение</button>
            ) : null}
          </li>
        ))}
      </ol>
    </>
  )
}

function Storage({ onClose }: { onClose: () => void }) {
  const stock = readStock()
  const bought = SHOP_ITEMS.filter((item) => stock[item.id] > 0)
  return (
    <>
      <h2>Склад</h2>
      <p>Нажмите «Поставить», затем клетку в зале.</p>
      {bought.length === 0 ? <p>Пока ничего не куплено.</p> : null}
      <ul className="goods-list">
        {bought.map((item) => (
          <li key={item.id} className="goods-item">
            <img src={ITEM_ART[item.art]} alt="" />
            <span>{item.name}</span>
            <button
              type="button"
              onClick={() => {
                uiState.placing = item.id
                onClose()
              }}
            >
              Поставить
            </button>
            <strong>{stock[item.id]}</strong>
            <small>Цена: {item.coins} монет</small>
          </li>
        ))}
      </ul>
    </>
  )
}

function Shop() {
  const [stock, setStock] = useState(readStock)
  function buy(id: ShopItemId) {
    setStock(buyItem(id))
  }
  return (
    <>
      <h2>Магазин</h2>
      <ul className="goods-list">
        {SHOP_ITEMS.map((item) => (
          <li key={item.id} className="goods-item">
            <img src={ITEM_ART[item.art]} alt="" />
            <span>{item.name}</span>
            <button type="button" data-buy={item.id} onClick={() => buy(item.id)}>
              Купить
            </button>
            <small>Цена: {item.coins} монет. На складе: {stock[item.id]}</small>
          </li>
        ))}
      </ul>
    </>
  )
}

function Settings() {
  const [soundOn, setSoundOn] = useState(uiState.soundOn)
  return (
    <>
      <h2>Настройки</h2>
      <p>Музыка играет в одном темпе. Вибрация включается при столкновении.</p>
      <button
        type="button"
        data-action="sound"
        onClick={() => {
          const next = !uiState.soundOn
          uiState.soundOn = next
          setSoundOn(next)
          if (next) startChiptune()
        }}
      >
        {soundOn ? 'Выключить музыку' : 'Включить музыку'}
      </button>
      <button
        type="button"
        data-action="logout"
        onClick={() => {
          void api('/api/auth/logout', {}).finally(() => {
            window.location.reload()
          })
        }}
      >
        Выйти
      </button>
    </>
  )
}
