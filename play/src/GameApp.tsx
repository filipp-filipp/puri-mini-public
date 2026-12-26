import { useEffect, useRef } from 'react'
import type Phaser from 'phaser'
import type { WaiterRestaurant } from './auth/api'
import { createGame } from './game/createGame'
import { startChiptune } from './game/music'
import { uiState } from './game/uiState'
import { StageControls, TopBar, useHudState } from './ui/Hud'

export function GameApp({
  view,
  onBack,
}: {
  view?: WaiterRestaurant
  onBack?: () => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const hud = useHudState()
  const viewing = Boolean(view)

  useEffect(() => {
    uiState.viewOnly = viewing
    uiState.characterSex = view?.sex ?? uiState.characterSex
    uiState.nearManager = false
    uiState.modal = null
    const parent = host.current
    if (!parent) return undefined
    const game: Phaser.Game = createGame(parent)
    startChiptune()
    return () => {
      game.destroy(true)
      uiState.viewOnly = false
      uiState.nearManager = false
      uiState.modal = null
    }
  }, [view, viewing])

  return (
    <div className="app">
      {view ? (
        <header className="topbar view-bar">
          <p>Ресторан официанта {view.name}</p>
          <p>
            {view.restaurantName}
            {view.nickname ? ` · ${view.nickname}` : ''}
          </p>
          <button type="button" onClick={onBack}>К списку</button>
        </header>
      ) : (
        <TopBar modal={hud.modal} onOpen={hud.onOpen} />
      )}
      <div className="stage">
        <div className="game" ref={host} />
        <StageControls
          modal={viewing ? null : hud.modal}
          nearManager={viewing ? false : hud.nearManager}
          onOpen={hud.onOpen}
          onClose={hud.onClose}
        />
      </div>
    </div>
  )
}
