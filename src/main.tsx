import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
// Written at build/dev time from the data branch (npm run baseline); not committed.
import baseline from './data/baseline.json'
import type { MarketFile } from './data/market'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App baseline={baseline as MarketFile} />
  </StrictMode>,
)
