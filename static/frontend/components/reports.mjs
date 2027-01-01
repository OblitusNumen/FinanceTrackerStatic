import { icon } from './icons.mjs'
import { $, esc, num, ratioPercent } from './format.mjs'
import { savingsRate } from '../domain/funds.mjs'
import { ui } from '../state.mjs'
import { today } from '../domain/periods.mjs'

const reportFolds=new Map()
function reportLine(label,values,style=''){
  return `<tr class="${style}"><th scope="row">${label}</th>${values.map(v=>'<td>'+v+'</td>').join('')}</tr>`
}
function reportBlock(id,label,values,body,tone,open=false){
  const visible=reportFolds.get(id)??open
  const head=body?`<button data-block="${id}" aria-expanded="${visible}" aria-controls="${id}">${icon('right')}${esc(label)}</button>`:esc(label)
  return `<tbody>${reportLine(head,values,'blockHead '+tone)}</tbody><tbody id="${id}" ${visible?'':'hidden'}>${body}</tbody>`
}
function reportMatrix(title,columns,content,controls='<button class="light" data-fold-report></button>',label='Показатель, ₽',aboveTable=''){
  return `<section class="matrixPanel"><div class="matrixBar"><h2>${title}</h2>${controls}</div>${aboveTable}
    <div class="matrixScroll" tabindex="0" aria-label="${title}"><table class="matrix"><thead><tr><th scope="col">${label}</th>${columns.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead>${content}</table></div>
    <div class="matrixRail" tabindex="0" aria-label="Горизонтальная прокрутка отчёта"><div></div></div></section>`
}
function updateReportToggle(panel){
  const toggle=panel.querySelector('[data-fold-report]')
  if(!toggle)return
  toggle.hidden=!panel.querySelector('[data-block]')
  const expand=!!panel.querySelector('[data-block][aria-expanded="false"]')
  toggle.innerHTML=icon(expand?'unfold':'fold')+(expand?'Развернуть всё':'Свернуть всё')
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-block],[data-fold-report]')
  if(!button)return
  const panel=button.closest('.matrixPanel')
  const all=button.hasAttribute('data-fold-report')
  const open=all?!!panel.querySelector('[data-block][aria-expanded="false"]'):$(button.dataset.block).hidden
  for(const item of all?panel.querySelectorAll('[data-block]'):[button]){
    const id=item.dataset.block
    reportFolds.set(id,open)
    $(id).hidden=!open
    item.setAttribute('aria-expanded',String(open))
  }
  updateReportToggle(panel)
  alignReport()
})
// The page scrolls vertically. Only the time axis scrolls inside the report.
function alignReport(jump=false){
  const areas=Array.from(document.querySelectorAll('.matrixScroll'))
  if(ui.page===5&&areas.length===2){
    // Use the wider cell for each date so the two reports stay aligned.
    const headers=areas.map(area=>Array.from(area.querySelectorAll('thead [data-snapshot]'),el=>el.closest('th')))
    for(const cells of headers)for(const th of cells)th.style.minWidth=''
    const widths=headers[0].map((th,i)=>Math.max(th.offsetWidth,headers[1][i].offsetWidth))
    for(const cells of headers)cells.forEach((th,i)=>{th.style.minWidth=widths[i]+'px'})
  }
  for(const area of areas)alignMatrix(area,jump)
  if(jump){
    const groups=ui.page===5?[areas]:areas.map(area=>[area])
    for(const group of groups)linkScroll(group.flatMap(area=>[area,area.closest('.matrixPanel').querySelector('.matrixRail')]))
  }
}
export function linkScroll(nodes){
  // Ignore delayed scroll events from mirrored elements during a drag.
  const mirrored=new Map()
  for(const from of nodes)from.onscroll=()=>{
    const expected=mirrored.get(from)
    mirrored.delete(from)
    if(from.scrollLeft===expected)return
    for(const to of nodes){
      if(to.scrollLeft===from.scrollLeft)continue
      to.scrollLeft=from.scrollLeft
      mirrored.set(to,to.scrollLeft)
    }
  }
}
function alignMatrix(area,jump){
  const head=area.querySelector('thead')
  const rail=area.closest('.matrixPanel').querySelector('.matrixRail')
  rail.hidden=area.scrollWidth<=area.clientWidth
  if(!rail.hidden)rail.firstElementChild.style.width=area.scrollWidth+'px'
  if(jump){
    const dates=Array.from(head.querySelectorAll('[data-snapshot]'))
    const pinned=ui.page===5?dates.find(d=>d.dataset.snapshot<=today)?.closest('th').cellIndex:1
    if(pinned)for(const row of head.closest('table').rows)row.cells[pinned]?.classList.add('pinnedValue')
    updateReportToggle(area.closest('.matrixPanel'))

  }
  if(jump&&ui.page===5){
    const dates=Array.from(head.querySelectorAll('[data-snapshot]'))
    const match=dates.find(d=>d.dataset.snapshot.startsWith(ui.m))
    if(match&&match!==dates[0]&&!match.closest('th').classList.contains('pinnedValue')){
      const cell=match.closest('th')
      const pinnedWidth=Array.from(head.rows[0].cells).reduce((sum,th)=>sum+(getComputedStyle(th).position==='sticky'?th.offsetWidth:0),0)
      area.scrollLeft=cell.offsetLeft-pinnedWidth
    }
  }
  if(rail.scrollLeft!==area.scrollLeft)rail.scrollLeft=area.scrollLeft
}
window.addEventListener('resize',()=>alignReport())

// Vertical sticking belongs to the page. Only horizontal scrolling is mirrored.
const headerObservers=[]
function pinTableHeader(){
  for(const observer of headerObservers)observer.disconnect()
  headerObservers.length=0
  for(const area of document.querySelectorAll('.matrixScroll,#treeScroll'))pinHeader(area)
}
function pinHeader(area){
  const table=area.querySelector('table'),head=table.tHead
  const frame=document.createElement('div')
  frame.className='pinnedTable'
  area.before(frame)
  const bar=document.createElement('div')
  bar.className='pinnedHeader'
  const mirror=table.cloneNode(false)
  const cells=Array.from(head.rows[0].cells)
  const columns=document.createElement('colgroup')
  for(const cell of cells)columns.append(document.createElement('col'))
  mirror.append(columns,head.cloneNode(true))
  bar.append(mirror)
  frame.append(bar,area)
  // Keep the original cells in table layout so edits and folds can resize columns.
  head.classList.add('sizingHead')
  head.inert=true
  function measure(){
    const widths=cells.map(cell=>cell.getBoundingClientRect().width)
    mirror.style.width=table.getBoundingClientRect().width+'px'
    widths.forEach((width,i)=>columns.children[i].style.width=width+'px')
    bar.style.marginBottom=-head.getBoundingClientRect().height+'px'
    bar.scrollLeft=area.scrollLeft
  }
  measure()
  const headerObserver=new ResizeObserver(measure)
  headerObservers.push(headerObserver)
  for(const cell of cells)headerObserver.observe(cell)
  area.addEventListener('scroll',()=>{bar.scrollLeft=area.scrollLeft},{passive:true})
  // Keyboard navigation can scroll the clipped header to a focused action.
  bar.addEventListener('scroll',()=>{
    if(bar.contains(document.activeElement)&&bar.scrollLeft!==area.scrollLeft)area.scrollLeft=bar.scrollLeft
  },{passive:true})
}

export { alignReport, pinTableHeader, reportBlock, reportFolds, reportLine, reportMatrix }

export function savingsDisplay(ratio){
  const target=savingsRate()
  const below=Number.isFinite(ratio)&&ratio<target/100
  return {value:ratioPercent(ratio),warning:below?'Ниже цели · '+num(target)+'%':''}
}
