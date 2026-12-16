// Game sounds, synthesized with Web Audio. Silent until unlock() runs on a user gesture (browser autoplay rules).
import { soundOn } from './prefs'

let ctx: AudioContext | undefined

// Call from a tap or keypress: creates or resumes the AudioContext.
export function unlock() {
  if (typeof AudioContext === 'undefined') return
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
}

// One note: starts at `at` seconds from now, glides from `from` to `to` Hz.
function note(c: AudioContext, at: number, dur: number, from: number, to = from) {
  const t = c.currentTime + at
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(from, t)
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur)
  gain.gain.setValueAtTime(0.06, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + dur)
}

// Clock tick: a dry click of band-passed noise with a ~30 ms decay; `tock` drops the pitch for a tick-tock feel.
function tick(c: AudioContext, tock: boolean) {
  const t = c.currentTime
  const src = c.createBufferSource()
  src.buffer = c.createBuffer(1, Math.ceil(c.sampleRate * 0.04), c.sampleRate)
  const data = src.buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = tock ? 2500 : 3500
  band.Q.value = 1.5
  const gain = c.createGain()
  gain.gain.setValueAtTime(0.12, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
  src.connect(band).connect(gain).connect(c.destination)
  src.start(t)
}

export function play(sound: 'tick' | 'tock' | 'won' | 'lost') {
  if (!ctx || ctx.state !== 'running' || !soundOn(localStorage)) return
  if (sound === 'tick' || sound === 'tock') tick(ctx, sound === 'tock')
  if (sound === 'won') [523, 659, 784, 1047].forEach((f, i) => note(ctx!, i * 0.1, i === 3 ? 0.35 : 0.12, f)) // C E G C
  if (sound === 'lost') note(ctx, 0, 0.6, 392, 165)
}
