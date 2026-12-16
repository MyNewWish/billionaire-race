// Small player settings kept in localStorage.
type Store = Pick<Storage, 'getItem' | 'setItem'>

export const showIntro = (s: Store) => !s.getItem('introSeen')
export const finishIntro = (s: Store) => s.setItem('introSeen', '1')
export const soundOn = (s: Store) => s.getItem('sound') !== 'off'
export const setSound = (s: Store, on: boolean) => s.setItem('sound', on ? 'on' : 'off')
