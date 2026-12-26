export type Dir = 'up' | 'down' | 'left' | 'right'

export type ModalName = 'tasks' | 'storage' | 'shop' | 'settings' | 'primer'
export type TaskPlace = 'table' | 'kitchen' | 'bar' | 'hall'

export const uiState = {
  dir: null as Dir | null,
  modal: null as ModalName | null,
  nearManager: false,
  characterSex: 'male' as 'male' | 'female',
  viewOnly: false,
  soundOn: true,
  moving: false,
  hallBusy: 0,
  placing: null as string | null,
  nearSpot: { table: false, kitchen: false, bar: false, hall: false },
}

export function setJoystick(dir: Dir | null) {
  uiState.dir = dir
}

export function setModal(modal: ModalName | null) {
  uiState.modal = modal
  if (modal) uiState.dir = null
}
