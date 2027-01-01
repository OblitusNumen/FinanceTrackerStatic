import { ui } from './state.mjs'
export function localizedPath(path){
  if(ui.dateFormat!=='local')path+=(path.includes('?')?'&':'?')+'dates='+ui.dateFormat
  const [route,query]=path.split('?')
  const params=new URLSearchParams(query)
  params.set('lang',ui.languageMode)
  if(route!=='/')params.set('page',route.slice(1))
  return './?'+params
}
const viewPaths=['/','/operations','/cashflow','/budget','/funds','/capital','/portfolio','/rebalance','/settings','/metrics','/guide']
export const showingTransfers=()=>new URLSearchParams(globalThis.location?.search).get('view')==='transfers'
const labels=['Обзор','Операции','Денежный поток','Бюджет','Цели и фонды','Капитал','Портфель','Ребалансировка','Данные','Показатели','Как пользоваться']
const icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 7h17l-5-5M21 17H4l5 5','M3 19V9m6 10V4m6 15v-7m6 7V6','M3 6h18v14H3z M3 6l14-4v4 M21 11h-7v4h7','M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12L22 2','M2 9l10-6 10 6zM5 12v6m7-6v6m7-6v6M2 21h20','M3 7h18v13H3zM8 7V3h8v4M3 12h18M12 11v3','M4 5h16M4 12h16M4 19h16M8 2v6m8 1v6m-6 1v6','M8 4H5v6l-3 2 3 2v6h3M16 4h3v6l3 2-3 2v6h-3','M3 3v18h18M6 15l5-6 4 3 6-8','M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15']

export const guideURL=topic=>localizedPath('/guide'+(topic?'?topic='+encodeURIComponent(topic):''))
export const guideTopic=()=>new URLSearchParams(globalThis.location?.search).get('topic')||''
export { icons, labels, viewPaths }
