import { expect, test } from 'vitest'
import { nextJitter } from './jitter'

test('nextJitter nudges a figure stuck for 5 s by one step around its true value, and resets on a real change', () => {
  const up = () => 0.9, down = () => 0.1
  let s = nextJitter(undefined, 31, 0, up)
  expect(s.nudge).toBe(0)
  s = nextJitter(s, 31, 4999, up)
  expect(s.nudge).toBe(0) // not yet
  s = nextJitter(s, 31, 5000, up)
  expect([s.r, s.nudge]).toEqual([31, 1])
  s = nextJitter(s, 31, 10_000, up)
  expect(s.nudge).toBe(1) // stays one step off, no build-up
  s = nextJitter(s, 31, 15_000, down)
  expect(s.nudge).toBe(-1)
  s = nextJitter(s, 32, 16_000, up)
  expect([s.r, s.nudge, s.at]).toEqual([32, 0, 16_000]) // true value moved: reset
})
