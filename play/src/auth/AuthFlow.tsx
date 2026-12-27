import { useState } from 'react'
import type { FormEvent } from 'react'
import { GameApp } from '../GameApp'
import { uiState } from '../game/uiState'
import { api, type WaiterRestaurant } from './api'
import { ManagerPanel } from './ManagerPanel'
import { OwnerPanel } from './OwnerPanel'
import { WaiterRestaurants } from './WaiterRestaurants'
import type { PublicUser, SessionStep, Sex } from './types'

const ERRORS: Record<string, string> = {
  invalid_login: 'Логин или пароль не подходят.',
  account_blocked: 'Аккаунт заблокирован.',
  too_many_attempts: 'Слишком много попыток. Подождите и попробуйте снова.',
  signed_out: 'Сначала войдите.',
}

export function AuthFlow({
  step,
  user,
  notice,
  onSession,
}: {
  step: SessionStep | 'login' | 'login_error' | 'activation'
  user: PublicUser | null
  notice: string
  onSession: (user: PublicUser, step: SessionStep, activatedNow?: boolean) => void
}) {
  if (step === 'office' && user) return <Office user={user} />

  return (
    <main className="auth-screen">
      <p className="auth-mark">Puri mini</p>
      {step === 'login' || step === 'login_error' ? <Login failed={step === 'login_error'} notice={notice} onSession={onSession} /> : null}
      {step === 'activation' ? <Activation onContinue={() => onSession(user!, user?.character ? 'restaurant' : 'character')} /> : null}
      {step === 'blocked' ? <Blocked /> : null}
      {step === 'character' ? <Character onSession={onSession} /> : null}
      {step === 'nickname' ? <Nickname onSession={onSession} /> : null}
    </main>
  )
}

function Login({
  failed,
  notice,
  onSession,
}: {
  failed: boolean
  notice: string
  onSession: (user: PublicUser, step: SessionStep, activatedNow?: boolean) => void
}) {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState(notice)

  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const result = await api('/api/auth/login', { login, password })
      if (!result.user || !result.step) {
        setMessage(ERRORS[result.error ?? ''] ?? 'Войти не получилось.')
        onSessionFail()
        return
      }
      onSession(result.user, result.step, result.activatedNow)
    } catch {
      setMessage('Сервер входа сейчас недоступен.')
      onSessionFail()
    }
  }

  function onSessionFail() {
    const form = document.querySelector('.auth-card')
    form?.setAttribute('data-login-error', '1')
  }

  return (
    <form className="auth-card" data-screen="login" data-login-error={failed ? '1' : '0'} onSubmit={(event) => void submit(event)}>
      <h1>Вход на смену</h1>
      <p>Логин и пароль выдаёт владелец. Самому зарегистрироваться нельзя.</p>
      <label>
        Логин
        <input value={login} autoComplete="username" onChange={(event) => setLogin(event.target.value)} />
      </label>
      <label>
        Пароль
        <input type="password" value={password} autoComplete="current-password" onChange={(event) => setPassword(event.target.value)} />
      </label>
      {message ? <p className="auth-error">{message}</p> : null}
      <button type="submit">Войти</button>
    </form>
  )
}

function Activation({ onContinue }: { onContinue: () => void }) {
  return (
    <section className="auth-card" data-screen="activation">
      <h1>Аккаунт активирован</h1>
      <p>Пароль подошёл. Аккаунт открыт. Дальше можно выбрать персонажа или войти в кабинет.</p>
      <button type="button" onClick={onContinue}>Дальше</button>
    </section>
  )
}

function Blocked() {
  return (
    <section className="auth-card" data-screen="blocked">
      <h1>Аккаунт заблокирован</h1>
      <p>Вход закрыт. Попросите владельца проверить аккаунт.</p>
    </section>
  )
}

function Character({ onSession }: { onSession: (user: PublicUser, step: SessionStep) => void }) {
  const [message, setMessage] = useState('')

  async function choose(sex: Sex) {
    const result = await api('/api/auth/character', { sex })
    if (!result.user || !result.step) {
      setMessage(ERRORS[result.error ?? ''] ?? 'Не получилось сохранить персонажа.')
      return
    }
    onSession(result.user, result.step)
  }

  return (
    <section className="auth-card" data-screen="character">
      <h1>Персонаж</h1>
      <p>Чёрная футболка, чёрные брюки и тёмная обувь. Надпись на футболке бело-красная.</p>
      <div className="choice-row">
        <button type="button" onClick={() => void choose('male')}>Мужской</button>
        <button type="button" onClick={() => void choose('female')}>Женский</button>
      </div>
      {message ? <p className="auth-error">{message}</p> : null}
    </section>
  )
}

function Nickname({ onSession }: { onSession: (user: PublicUser, step: SessionStep) => void }) {
  const [nickname, setNickname] = useState('')
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const result = await api('/api/auth/nickname', { nickname })
    if (!result.user || !result.step) {
      setMessage(ERRORS[result.error ?? ''] ?? 'Никнейм не сохранился.')
      return
    }
    onSession(result.user, result.step)
  }

  return (
    <form className="auth-card" data-screen="nickname" onSubmit={(event) => void submit(event)}>
      <h1>Никнейм</h1>
      <p>Так вас будут видеть в смене. Потом его можно оставить как есть.</p>
      <label>
        Никнейм
        <input value={nickname} maxLength={40} onChange={(event) => setNickname(event.target.value)} />
      </label>
      {message ? <p className="auth-error">{message}</p> : null}
      <button type="submit">Сохранить</button>
    </form>
  )
}

function Office({ user }: { user: PublicUser }) {
  const [listOpen, setListOpen] = useState(false)
  const [visit, setVisit] = useState<WaiterRestaurant | null>(null)

  if (visit) {
    uiState.characterSex = visit.sex ?? 'male'
    return <GameApp view={visit} onBack={() => setVisit(null)} />
  }

  return (
    <main className="auth-screen">
      <p className="auth-mark">Puri mini</p>
      {listOpen ? (
        <WaiterRestaurants onBack={() => setListOpen(false)} onOpen={setVisit} />
      ) : user.role === 'owner' ? (
        <OwnerPanel user={user} onOpenRestaurants={() => setListOpen(true)} />
      ) : user.role === 'manager' ? (
        <ManagerPanel user={user} onOpenRestaurants={() => setListOpen(true)} />
      ) : (
        <section className="auth-card" data-screen="office">
          <h1>Кабинет</h1>
          <p>Отдельный персонаж для этой должности не создаётся. Логин и прежний профиль остаются.</p>
        </section>
      )}
    </main>
  )
}
