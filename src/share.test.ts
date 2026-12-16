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
