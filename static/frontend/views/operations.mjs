import { dataset, ui } from '../state.mjs'
import { table, tableRows } from '../components/layout.mjs'
import { monthLabel, reportDate, today } from '../domain/periods.mjs'
import { showingTransfers } from '../routes.mjs'
import { icon } from '../components/icons.mjs'
import { liquidityAt } from '../domain/capital.mjs'
import { esc, operationDate, signed, rub } from '../components/format.mjs'
import { amount, flow, periodFlow, types } from '../domain/cashflow.mjs'
import { action, newRow, quickAmount } from '../components/rows.mjs'
import { reportTable } from '../components/sorting.mjs'
import { linkScroll } from '../components/reports.mjs'

let operationObserver, moreOperations, railObserver

const operationBatch=100
export function unmountOperations(){
  operationObserver?.disconnect()
  railObserver?.disconnect()
}
function mountJournalRail(area){
  const rail=document.createElement('div')
  rail.className='matrixRail journalRail'
  rail.tabIndex=0
  rail.setAttribute('aria-label',ui.language==='en'?'Scroll transactions horizontally':'Горизонтальная прокрутка операций')
  const track=rail.appendChild(document.createElement('div'))
  area.after(rail)
  area.classList.add('journalScroll')
  linkScroll([area,rail])
  const size=()=>{
    rail.hidden=area.scrollWidth<=area.clientWidth
    track.style.width=area.scrollWidth+'px'
    rail.scrollLeft=area.scrollLeft
  }
  size()
  railObserver=new ResizeObserver(size)
  railObserver.observe(area)
  railObserver.observe(area.querySelector('table'))
}
function observeOperations(){
  unmountOperations()
  if(ui.page!==1)return
  const area=document.querySelector('#view .scroll')
  if(area)mountJournalRail(area)
  if(!moreOperations)return
  const body=document.querySelector('#rows tbody')
  const append=moreOperations
  const observer=new IntersectionObserver(entries=>{
    if(!body.isConnected||!entries.some(e=>e.isIntersecting))return
    observer.disconnect()
    if(append(body))observer.observe(body.lastElementChild)
  },{rootMargin:'900px 0px'})
  operationObserver=observer
  observer.observe(body.lastElementChild)
}
function operationTable(headers,ordered,show){
  let end=typeof IntersectionObserver==='undefined'?ordered.length:ui.operationLimit
  const batch=(start,stop)=>ordered.slice(start,stop).map(r=>show(r.item))
  moreOperations=end>=ordered.length?null:body=>{
    const start=end
    ui.operationLimit=end+=operationBatch
    body.insertAdjacentHTML('beforeend',tableRows(headers,batch(start,end)))
    return end<ordered.length
  }
  return table(headers,batch(0,end),'operations')
}
const rangeOps=()=>periodFlow(dataset.data.operations,ui.dashboardRange,today).ops
const rangeLabel=()=>reportDate(ui.dashboardRange.start)+' — '+reportDate(ui.dashboardRange.end)
function transactions(ops,n=Infinity){
  const rows=ops.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,n)
  const headers=['Дата','Сумма','Категория и комментарий','Счёт']
  const description=x=>['<div class="description"><span translate="no">'+esc(x.category)+'</span><small'+(x.note?' translate="no"':'')+'>'+esc(x.note||x.type)+'</small></div>','<span translate="no">'+esc(x.bank)+'</span>']
  if(ui.page!==1)return '<div class="recentOps">'+table(headers,rows.map(x=>[operationDate(x.date),signed(amount(x)),...description(x)]))+'</div>'
  const indices=new Map(dataset.data.operations.map((x,i)=>[x,i]))
  const show=x=>[operationDate(x.date),
    quickAmount('operations',indices.get(x),'',x.amount,signed(amount(x)),'Сумма операции без знака типа · '+x.category),...description(x),action('operations',indices.get(x))]
  return reportTable('operations',[...headers,''],rows,x=>[x.date,amount(x),x.category,x.bank],show,operationTable)
}
export function filterRows(source,filters,query){
  const {category,bank,type,start,end,min,max}=filters
  return source.filter(o=>
    (!category||o.category===category)&&(!bank||o.bank===bank)&&
    (!type||(type==='expenses'?[types[1],types[2]].includes(o.type):o.type===type))&&
    (!start||o.date>=start)&&(!end||o.date<=end)&&
    (!min||Math.abs(o.amount)>=+min)&&(!max||Math.abs(o.amount)<=+max)&&
    (!query||Object.values(o).join(' ').toLowerCase().includes(query)))
}
function filterControls(){
  const f=ui.opFilters
  const options=(key,label,list)=>`<label>${label}<select data-operation-filter="${key}"><option value="">Все</option>${list.map(v=>`<option value="${esc(v)}" ${f[key]===v?'selected':''}>${v==='expenses'&&key==='type'?'Расходы с возвратами':esc(v)}</option>`).join('')}</select></label>`
  const field=(key,label,type)=>`<label>${label}<input type="${type}" data-operation-filter="${key}" value="${esc(f[key]||'')}" ${type==='number'?'min="0" step="any"':''}></label>`
  const distinct=k=>[...new Set(dataset.data.operations.map(o=>o[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'))
  return `<details class="opFilters" ${Object.values(f).some(Boolean)?'open':''}><summary>Фильтры</summary><div class="row">
    ${options('type','Тип',[...types,'expenses'])}${options('category','Категория',distinct('category'))}${options('bank','Счёт',distinct('bank'))}
    ${field('start','С','date')}${field('end','По','date')}${field('min','От, ₽','number')}${field('max','До, ₽','number')}
    <button class="light" data-clear-filters>Сбросить</button></div></details>`
}
function filteredOps(){
  const source=ui.allOps?dataset.data.operations:ui.dashboardRange?rangeOps():flow(ui.m).ops
  const query=ui.opQuery.trim().toLowerCase()
  const matches=filterRows(source,ui.opFilters,query)
  return '<small class="opCount">Операций · '+matches.length+(ui.allOps?'':' · '+(ui.dashboardRange?rangeLabel():monthLabel(ui.m)))+'</small>'+transactions(matches)
}
function transferJournal(){
  const estimate=liquidityAt()
  const records=(dataset.data.transfers??[]).map((x,i)=>({...x,i,
    status:x.date>today?'Будущий':!estimate?'Нет снимка':x.date<estimate.date?'До снимка':'Учтён'
  })).reverse().sort((a,b)=>b.date.localeCompare(a.date))
  const metric=(name,value)=>`<div><small>${name}</small><strong>${value}</strong></div>`
  const breakdown=estimate?`<div class="liquidMetrics">
    ${metric('На '+reportDate(estimate.date),rub(estimate.snapshot.liquid))}
    ${metric('Операционный поток',signed(estimate.delta))}
    ${metric('Переводы',signed(estimate.transfers))}
    ${metric('Чистая ликвидность',rub(estimate.value))}
    </div>`:'<p>Для расчёта ликвидности нужен снимок капитала.</p>'
  return `${breakdown}
    <div class="journalHeading"><h2>Вклады и инвестиции</h2>${newRow('transfers','Перевод')}</div>
    <small>В расчёт входят переводы с даты снимка по сегодня. Переводы между картами и погашение кредитки можно пропустить.</small>
    ${records.length?reportTable('transfers',['Дата','Сумма','Направление','Комментарий','В расчёте',''],records,
      x=>[x.date,x.amount,Math.sign(x.amount),x.note,x.status],
      x=>[operationDate(x.date),signed(x.amount),x.amount>0?'На счёт или карту':'На вклад или в инвестиции','<span translate="no">'+esc(x.note||'')+'</span>',x.status,action('transfers',x.i)]):'<p class="emptyTransfers">Здесь появятся переводы на вклады, брокерские счета и обратно.</p>'}`
}
function operations(){
  const transfers=showingTransfers()
  const tabs=`<div class="flowModes journalTabs" role="group" aria-label="Вид операций">
    <button data-journal="operations" aria-pressed="${!transfers}">${icon('receipt')}Доходы и расходы</button>
    <button data-journal="transfers" aria-pressed="${transfers}">${icon('transfer')}Переводы</button>
  </div>`
  if(transfers){
    moreOperations=null
    return `<section>${tabs}${transferJournal()}</section>`
  }
  return '<section>'+tabs+'<div class="row">'+newRow('operations','Операция')+
    '<input id="query" type="search" value="'+esc(ui.opQuery)+'" placeholder="Поиск по операциям"><label><input id="all" type="checkbox" style="display:inline" '+(ui.allOps?'checked':'')+'> За всё время</label></div>'+filterControls()+'<div id="rows">'+filteredOps()+'</div></section>'
}

export { filteredOps, observeOperations, operationBatch, operations, rangeLabel, transactions }
