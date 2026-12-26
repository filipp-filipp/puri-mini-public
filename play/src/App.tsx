import { useEffect, useState } from 'react'
import { api } from './auth/api'
import { AuthFlow } from './auth/AuthFlow'
import type { PublicUser, SessionStep } from './auth/types'
import { GameApp } from './GameApp'
import { uiState } from './game/uiState'

type Gate =
  | { kind: 'loading' }
  | { kind: 'login'; failed: boolean; notice: string }
  | { kind: 'activation'; user: PublicUser }
  | { kind: 'flow'; user: PublicUser; step: SessionStep }

export function App() {
  const [gate, setGate] = useState<Gate>({ kind: 'loading' })

  useEffect(() => {
    let ignore = false
    void api('/api/auth/session')
      .then((current) => {
        if (ignore) return
        if (current.user && current.step) setGate({ kind: 'flow', user: current.user, step: current.step })
        else setGate({ kind: 'login', failed: false, notice: '' })
      })
      .catch(() => {
        if (!ignore) setGate({ kind: 'login', failed: true, notice: 'Сервер входа сейчас недоступен.' })
      })
    return () => {
      ignore = true
    }
  }, [])

  function onSession(user: PublicUser, step: SessionStep, activatedNow?: boolean) {
    if (user.status === 'blocked' || step === 'blocked') {
      setGate({ kind: 'flow', user, step: 'blocked' })
      return
    }
    if (activatedNow) {
      setGate({ kind: 'activation', user })
      return
    }
    setGate({ kind: 'flow', user, step })
  }

  if (gate.kind === 'loading') {
    return (
      <main className="auth-screen">
        <section className="auth-card">
          <h1>Puri mini</h1>
          <p>Проверяем смену.</p>
        </section>
      </main>
    )
  }

  if (gate.kind === 'login') {
    return (
      <AuthFlow
        step={gate.failed ? 'login_error' : 'login'}
        user={null}
        notice={gate.notice}
        onSession={onSession}
      />
    )
  }

  if (gate.kind === 'activation') {
    return (
      <AuthFlow
        step="activation"
        user={gate.user}
        notice=""
        onSession={(user) => setGate({
          kind: 'flow',
          user,
          step: user.role !== 'waiter' ? 'office' : user.character ? (user.character.nickname ? 'restaurant' : 'nickname') : 'character',
        })}
      />
    )
  }

  if (gate.step === 'restaurant') {
    uiState.characterSex = gate.user.character?.sex ?? 'male'
    return <GameApp />
  }

  return <AuthFlow step={gate.step} user={gate.user} notice="" onSession={onSession} />
}
