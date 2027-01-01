import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Cloud } from './cloud'
import { Db } from './db'
import { Store } from './store'
import { Ctx } from './ui'
import './style.css'

async function boot() {
  const store = new Store(await Db.open(), 'time-planner')
  await store.load()
  const cloud = new Cloud(store)
  await cloud.start()
  navigator.storage?.persist?.()
  createRoot(document.getElementById('root')!).render(<Ctx.Provider value={{ store, cloud }}><App /></Ctx.Provider>)
}
boot().catch((e) => {
  document.getElementById('root')!.textContent = `앱을 열지 못했습니다. 사생활 보호 모드라면 일반 창에서 열어 주세요. (${e?.message ?? e})`
})
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
