import { expect, test } from 'vitest'
import { share } from './share'

const URL = 'https://billionaire-race.mynewwish.com/'

test('with a share sheet, it opens the sheet and returns shared', async () => {
  const shared: ShareData[] = []
  expect(await share({ share: async (d: ShareData) => void shared.push(d) })).toBe('shared')
  expect(shared).toEqual([{ title: 'Beat the Billionaire', text: 'Think you can out-invest Elon Musk?', url: URL }])
})

test('closing the share sheet is not an error', async () => {
  const closed = async () => { throw new DOMException('Share canceled', 'AbortError') }
  expect(await share({ share: closed })).toBe('shared')
})

test('with only a clipboard, it copies the link and returns copied', async () => {
  const copied: string[] = []
  expect(await share({ clipboard: { writeText: async (t: string) => void copied.push(t) } })).toBe('copied')
  expect(copied).toEqual([URL])
})

test('with neither, it returns none', async () => {
  expect(await share({})).toBe('none')
})

test('when the sheet is refused and copying is blocked, it returns none', async () => {
  const refused = async () => { throw new DOMException('Not allowed', 'NotAllowedError') }
  const blocked = async () => { throw new DOMException('Not allowed', 'NotAllowedError') }
  expect(await share({ share: refused, clipboard: { writeText: blocked } })).toBe('none')
})

test('a share sheet that rejects with a non-Error still falls back instead of throwing', async () => {
  const copied: string[] = []
  const odd = () => Promise.reject(undefined)
  expect(await share({ share: odd, clipboard: { writeText: async (t: string) => void copied.push(t) } })).toBe('copied')
  expect(copied).toEqual([URL])
})
