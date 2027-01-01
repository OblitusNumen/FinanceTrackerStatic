import {homeURL,readHome} from './home-options.mjs'
import { ui, dateFormatFrom, languageFrom } from './state.mjs'
import { render } from './render.mjs'
import { treeDirty } from './views/portfolio.mjs'
import { modal } from './components/rows.mjs'
import { gridDiscard } from './views/settings.mjs'
import { toast } from './components/feedback.mjs'

import { guideTopic, guideURL, icons, labels, viewPaths, showingTransfers, localizedPath } from './routes.mjs'

function pageFromPath(path){
  path='/'+(new URLSearchParams(location.search).get('page')||'')
  if(path.replace(/\/$/,'')==='/budget-plan')return 3
  return Math.max(0,viewPaths.indexOf(path.replace(/\/$/,'')||'/'))
}
export function sectionURL(index,transfers=showingTransfers()){
  if(index===10)return guideURL(ui.page===10?guideTopic():'')
  return index===0?homeURL():localizedPath(viewPaths[index]+(index===1&&transfers?'?view=transfers':''))
}
function openSection(index,transfers=false){
  if(index!==ui.page||index===1&&showingTransfers()!==transfers){
    const path=sectionURL(index,transfers)
    history.pushState({finance:++ui.viewIndex},'',path)
  }
  ui.page=index
  render()
  window.scrollTo(0,0)
}
export function openGuide(topic){
  if(ui.page!==10||guideTopic()===topic)return
  history.pushState({finance:++ui.viewIndex},'',guideURL(topic))
  render()
  window.scrollTo(0,0)
}
export function openHomeMode(mode){
  if(ui.page!==0||mode===ui.homeMode||!['today','analytics'].includes(mode))return
  ui.homeMode=mode
  history.pushState({finance:++ui.viewIndex},'',homeURL())
  render()
  window.scrollTo(0,0)
}
export function openLanguage(language){
  if(language===ui.languageMode)return
  ui.languageMode=language
  history.pushState({finance:++ui.viewIndex},'',sectionURL(ui.page))
  render()
}
export function openDateFormat(format){
  if(format===ui.dateFormat)return
  ui.dateFormat=format
  history.pushState({finance:++ui.viewIndex},'',sectionURL(ui.page))
  render()
}
function followHistory(event){
  const next=pageFromPath(location.pathname)
  const index=event.state?.finance
  if(next===ui.page&&index===ui.viewIndex)return
  if(treeDirty()||modal.open||(ui.gridDirty&&!gridDiscard())){
    if(treeDirty())toast(ui.saveError||'Дождитесь сохранения портфеля')
    if(modal.open)modal.close()
    if(Number.isInteger(index)&&index!==ui.viewIndex)history.go(ui.viewIndex-index)
    else history.replaceState({finance:ui.viewIndex},'',sectionURL(ui.page))
    return
  }
  ui.gridDirty=false
  ui.dashboardRange=null
  ui.viewIndex=Number.isInteger(index)?index:0
  ui.languageMode=languageFrom(location.search)
  ui.dateFormat=dateFormatFrom(location.search)
  if(next===0)readHome(location.search)
  ui.page=next
  render()
  window.scrollTo(0,0)
}

export { followHistory, icons, labels, openSection, pageFromPath, viewPaths }
