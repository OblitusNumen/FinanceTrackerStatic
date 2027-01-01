import {localizedPath} from './routes.mjs'
import {icon} from './components/icons.mjs'
import {ui} from './state.mjs'

export function readHome(search){
  ui.homeMode=new URLSearchParams(search).get('mode')==='analytics'?'analytics':'today'
}
export function homeURL(){
  return localizedPath('/?mode='+ui.homeMode)
}
export function overviewBar(){
  const daily=ui.homeMode==='today'
  return `<div class="overviewBar">
    <div class="homeSwitch" role="group" aria-label="Режим обзора">
      <button data-home-mode="today" aria-pressed="${daily}">${icon('calendar')}Сегодня</button>
      <button data-home-mode="analytics" aria-pressed="${!daily}">${icon('analysis')}Аналитика</button>
    </div></div>`
}
