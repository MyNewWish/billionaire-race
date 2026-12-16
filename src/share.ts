// Shares the game's link: share sheet, else clipboard, else nothing.
type Nav = { share?: (d: ShareData) => Promise<void>; clipboard?: Pick<Clipboard, 'writeText'> }

const data = { title: 'Beat the Billionaire', text: 'Think you can out-invest Elon Musk?', url: 'https://billionaire-race.mynewwish.com/' }

export async function share(n: Nav): Promise<'shared' | 'copied' | 'none'> {
  if (n.share) {
    try { await n.share(data); return 'shared' }
    catch (e) { if ((e as Error | undefined)?.name === 'AbortError') return 'shared' } // user closed the sheet; other failures fall back to copying
  }
  try { await n.clipboard?.writeText(data.url); if (n.clipboard) return 'copied' } catch { /* copy blocked */ }
  return 'none'
}
