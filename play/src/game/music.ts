import { uiState } from './uiState'

const LEAD = [392, 494, 587, 494, 440, 523, 659, 523, 392, 440, 494, 392, 330, 392, 440, 494]
const BASS = [196, 196, 220, 196, 175, 196, 220, 247]
const HOP = [784, 0, 880, 0]
const WAIT = 180

let context: AudioContext | null = null
let timer: number | null = null
let step = 0

function note(freq: number, duration: number, volume: number, type: OscillatorType) {
  if (!context || freq <= 0) return
  const osc = context.createOscillator()
  const gain = context.createGain()
  osc.type = type
  osc.frequency.value = freq
  gain.gain.setValueAtTime(volume, context.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration)
  osc.connect(gain)
  gain.connect(context.destination)
  osc.start()
  osc.stop(context.currentTime + duration)
}

function tick() {
  if (!uiState.soundOn || !context) return
  if (context.state === 'suspended') void context.resume()
  note(LEAD[step % LEAD.length] ?? 392, 0.14, 0.045, 'square')
  if (step % 2 === 0) note(BASS[Math.floor(step / 2) % BASS.length] ?? 196, 0.2, 0.022, 'triangle')
  note(HOP[step % HOP.length] ?? 0, 0.06, 0.018, 'square')
  step += 1
  if (timer !== null) {
    window.clearTimeout(timer)
    timer = window.setTimeout(tick, WAIT)
  }
}

export function startChiptune() {
  if (!uiState.soundOn) return
  if (!context) {
    const Audio = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Audio) return
    context = new Audio()
  }
  if (context.state === 'suspended') void context.resume()
  if (timer !== null) return
  timer = window.setTimeout(tick, 0)
}

export function stopChiptune() {
  if (timer !== null) window.clearTimeout(timer)
  timer = null
  step = 0
  if (context) {
    void context.close()
    context = null
  }
}
