// Display-only nudge for Live figures (the game core stays deterministic).
import { useRef } from 'react'

// r: the true value in steps of the last shown decimal; nudge: -1, 0 or +1 step around it.
export type Jitter = { r: number; at: number; nudge: number }

/** Next state: a new true value resets; 5 s without a change nudges ±1 step around the true value (never builds up). */
export function nextJitter(s: Jitter | undefined, r: number, now: number, rand: () => number): Jitter {
  if (!s || s.r !== r) return { r, at: now, nudge: 0 }
  if (now - s.at < 5000) return s
  return { r, at: now, nudge: rand() < 0.5 ? -1 : 1 }
}

/** `value` rounded to `step` (one unit of the last shown decimal), nudged while `on`. Re-checked on each render. */
export function useJitter(value: number, step: number, on: boolean) {
  const s = useRef<Jitter>(undefined)
  s.current = nextJitter(s.current, Math.round(value / step), Date.now(), Math.random)
  return on ? (s.current.r + s.current.nudge) * step : value
}
