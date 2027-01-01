import {localizePage,translate} from './locale.mjs'
import {clearPanels} from './components/charts.mjs'
import {homeURL} from './home-options.mjs'
import { icons, labels, viewPaths, showingTransfers, localizedPath } from './routes.mjs'
import { ui, decimalSeparator } from './state.mjs'
import { $ } from './components/format.mjs'
import { alignReport, pinTableHeader } from './components/reports.mjs'

let pages,unmount
export function registerPages(views){pages=views}

function render(){
  unmount?.()
  clearPanels()
  unmount=pages[ui.page].unmount
  document.title=translate(labels[ui.page]+' · Финансы')
  document.querySelector('h1').textContent=labels[ui.page]
  $('month').value=ui.m
  $('month').hidden=(ui.page===1&&showingTransfers())||(ui.page===0&&ui.homeMode==='today')||[6,7,8,9,10].includes(ui.page)||(ui.page===2&&ui.flowPeriod==='all'&&!ui.dashboardRange)
  document.querySelector('nav').innerHTML=[0,1,2,3,4,5,6,7,9,10,8].map(i=>({1:'<b>Личные финансы</b>',5:'<b>Капитал и инвестиции</b>',9:'<b>Инструменты</b>',10:'<b>Настройки</b>'}[i]||'')+'<a href="'+(i===0?homeURL():localizedPath(viewPaths[i]))+'" data-index="'+i+'" '+(ui.page===i?'class="active" aria-current="page"':'')+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>'+labels[i]+'</a>').join('')
  document.documentElement.lang=ui.language
  document.querySelector('nav').insertAdjacentHTML('beforeend',`<div class="preferences">
    <label>Числа<select id="decimalSeparator"><option value=",">1 234,56</option><option value=".">1,234.56</option></select></label>
    <label>Даты<select id="dateFormat"><option value="local">По языку</option><option value="system">Системный</option><option value="iso">2027-01-31</option><option value="dmy">31.01.2027</option></select></label>
    <label>Язык<select id="language"><option value="ru">Русский</option><option value="en">English</option><option value="system">${ui.language==='en'?'System':'Системный'}</option></select></label>
  </div>`)
  $('decimalSeparator').value=decimalSeparator()
  $('language').value=ui.languageMode
  $('dateFormat').value=ui.dateFormat
  $('view').dataset.page=ui.page
  $('view').innerHTML=pages[ui.page].html()
  localizePage()
  const nav=document.querySelector('nav'),current=nav.querySelector('a.active')
  if(current&&nav.scrollWidth>nav.clientWidth){
    const rect=current.getBoundingClientRect()
    nav.scrollLeft+=rect.left-nav.getBoundingClientRect().left+(rect.width-nav.clientWidth)/2
  }
  pages[ui.page].mount?.()
  if([2,3,4,5].includes(ui.page))alignReport(true)
  pinTableHeader()
}

export { render }
