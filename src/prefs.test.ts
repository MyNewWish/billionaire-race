import { expect, test } from 'vitest'
import { finishIntro, setSound, showIntro, soundOn } from './prefs'

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }

test('the intro shows on the first start and not after Start', () => {
  const s = store()
  expect(showIntro(s)).toBe(true)
  finishIntro(s)
  expect(showIntro(s)).toBe(false)
})

test('sound is on by default and the toggle is remembered', () => {
  const s = store()
  expect(soundOn(s)).toBe(true)
  setSound(s, false)
  expect(soundOn(s)).toBe(false)
  setSound(s, true)
  expect(soundOn(s)).toBe(true)
})
