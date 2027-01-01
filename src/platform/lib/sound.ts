const SOUND_KEY = 'yayplay.sound'

export type SoundEffect =
  | 'cardPlay'
  | 'cardDraw'
  | 'actionSkip'
  | 'actionReverse'
  | 'actionDrawBig'
  | 'lastCardCall'
  | 'yourTurn'
  | 'right'
  | 'wrong'
  | 'matchOver'
  | 'winFanfare'

let audioCtx: AudioContext | null = null

export function readSoundEnabled(): boolean {
  try {
    const saved = localStorage.getItem(SOUND_KEY)
    if (saved === 'off') return false
    if (saved === 'on') return true
    return true
  } catch {
    return true
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off')
  } catch {
    // Storage unavailable — keep in-memory state only.
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) {
    try {
      audioCtx = new Ctor()
    } catch {
      return null
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined)
  }
  return audioCtx
}

function tone(ctx: AudioContext, freq: number, start: number, duration: number, type: OscillatorType = 'triangle', gainPeak = 0.08): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start)
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + start)
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + start + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(ctx.currentTime + start)
  osc.stop(ctx.currentTime + start + duration + 0.02)
}

export function playSound(effect: SoundEffect, enabled = readSoundEnabled()): void {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return

  switch (effect) {
    case 'cardPlay':
      tone(ctx, 420, 0, 0.08, 'triangle', 0.07)
      tone(ctx, 640, 0.04, 0.09, 'sine', 0.06)
      break
    case 'cardDraw':
      tone(ctx, 300, 0, 0.07, 'sine', 0.05)
      tone(ctx, 260, 0.04, 0.08, 'sine', 0.04)
      break
    case 'actionSkip':
      tone(ctx, 520, 0, 0.08, 'square', 0.045)
      tone(ctx, 320, 0.08, 0.14, 'square', 0.045)
      break
    case 'actionReverse':
      tone(ctx, 380, 0, 0.07, 'triangle', 0.06)
      tone(ctx, 560, 0.06, 0.07, 'triangle', 0.06)
      tone(ctx, 380, 0.12, 0.08, 'triangle', 0.05)
      break
    case 'actionDrawBig':
      tone(ctx, 260, 0, 0.12, 'sawtooth', 0.05)
      tone(ctx, 210, 0.09, 0.14, 'sawtooth', 0.05)
      tone(ctx, 170, 0.18, 0.22, 'sawtooth', 0.06)
      break
    case 'lastCardCall':
      tone(ctx, 660, 0, 0.1, 'triangle', 0.08)
      tone(ctx, 880, 0.08, 0.16, 'triangle', 0.09)
      break
    case 'yourTurn':
      tone(ctx, 587, 0, 0.09, 'sine', 0.06)
      tone(ctx, 784, 0.08, 0.14, 'sine', 0.06)
      break
    case 'right':
      tone(ctx, 659, 0, 0.1, 'triangle', 0.07)
      tone(ctx, 988, 0.09, 0.2, 'triangle', 0.08)
      break
    case 'wrong':
      tone(ctx, 294, 0, 0.14, 'triangle', 0.07)
      tone(ctx, 220, 0.12, 0.22, 'triangle', 0.07)
      break
    case 'matchOver':
      tone(ctx, 523, 0, 0.12, 'sine', 0.06)
      tone(ctx, 440, 0.11, 0.12, 'sine', 0.06)
      tone(ctx, 523, 0.22, 0.22, 'sine', 0.06)
      break
    case 'winFanfare':
      tone(ctx, 523, 0, 0.14, 'triangle', 0.08)
      tone(ctx, 659, 0.12, 0.14, 'triangle', 0.08)
      tone(ctx, 784, 0.24, 0.14, 'triangle', 0.08)
      tone(ctx, 1047, 0.36, 0.34, 'triangle', 0.1)
      break
  }
}

export function triggerHaptic(pattern: number | number[] = 30, enabled = readSoundEnabled()): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    navigator.vibrate(pattern)
  } catch {
    // Ignore devices or browsers blocking vibration.
  }
}
