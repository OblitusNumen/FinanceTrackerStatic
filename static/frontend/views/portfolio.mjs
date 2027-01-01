import {sunSector,portfolioHue,portfolioLegend,portfolioTrail,targetFigure,portfolioCenter} from './allocation-charts.mjs'
import { $, decimal, balanceAmount, esc, num, pct, rub, signed } from '../components/format.mjs'
import { dataset, ui } from '../state.mjs'
import { bindTreeView, changeTree, expanded, folded, historyTree, parentPath, persistTree, statusTree, treeDirty, treeList, treeNode } from '../tree.mjs'
import { toast } from '../components/feedback.mjs'
import { captureListPosition } from '../components/scroll.mjs'
import { pinTableHeader } from '../components/reports.mjs'
import { icon } from '../components/icons.mjs'
import { contractResult, isDerivative } from '../domain/rebalance.mjs'
import { hasMarketQuote, numPrice, quoteCaption } from '../components/quotes.mjs'
import { orderTree, reportTable, sortHeading } from '../components/sorting.mjs'
import { cards, section, table } from '../components/layout.mjs'
import { reportDate, today } from '../domain/periods.mjs'
import { sum } from '../domain/common.mjs'
import { hideRingTip } from './overview.mjs'
import { portfolio, findHoldings } from '../domain/portfolio.mjs'
import { isAsset, modal, openRow } from '../components/rows.mjs'

let movingPath=null
bindTreeView(drawTree,updateMetrics)
function drawTree(){
  const restore=captureListPosition('#treeScroll,.sunRows,#view .scroll')
  $('view').innerHTML=holdings()
  pinTableHeader()
  restore()
  statusTree()
}
function treeInput(id,key,label,v,extra=''){
  const name=key==='name'
  return `<input data-path="${id}" data-field="${key}" aria-label="${esc(label)}" title="${esc(label)}"
    type="${name?'text':'number'}" ${name?'':(extra==='signed'?'':'min="0" ')+'step="'+(['lot','lots'].includes(key)?'1':'any')+'"'}
    required value="${esc(v)}" ${extra}>`
}
const asPercent=x=>+(x*100).toFixed(2)
const treeButton=(op,id,text,title,cls='')=>`<button type="button" class="${cls}" data-tree="${op}" data-path="${id}" title="${esc(title)}" aria-label="${esc(title)}">${text}</button>`
function metrics(record,target){
  const {amount,actual,target:share}=record
  return {
    amount:rub(amount),
    actual:pct(actual),
    global:pct(share),
    deviation:record.member?'—':balanceAmount(amount-target*share),
    goal:record.member?'—':rub(target*share)
  }
}
const allocationPercent=v=>decimal(v*100,6)+'%'
function allocationLabel(group){
  if(group.compound)return '<span class="allocated">Составной актив</span>'
  const {assigned,delta}=group
  if(Math.abs(delta)<=1e-7)return '<span class="allocated">'+icon('check')+' 100%</span>'
  return '<span class="allocationWarn">'+icon('warn')+' '+allocationPercent(assigned)+' · '+
    (delta>0?'осталось ':'избыток ')+allocationPercent(Math.abs(delta))+'</span>'
}
function allocationSummary(port){
  const root=port.allocations.get('')
  const issues=port.warnings.filter(g=>g.path)
  return '<b>Портфель</b> '+allocationLabel(root)+issues.map(g=>
    '<button type="button" class="issueLink" data-tree="locate" data-path="'+g.path+'">'+esc(g.name)+' '+allocationLabel(g)+'</button>').join('')
}
function lockButton(r){
  const action=r.inherited?'Заблокировано родительской категорией':
    r.locked?'Разрешить ребалансировку':'Исключить из ребалансировки'
  const title=action+' · '+esc(r.node.name)
  return `<button type="button" class="rebalanceLock" data-tree="lock" data-path="${r.id}" aria-pressed="${r.locked}" ${r.inherited?'disabled':''} title="${title}" aria-label="${title}">${icon(r.locked?'lock':'unlock')}</button>`
}
function treeRow(r,port,hues){
  const {node:x,id,depth}=r
  const group=!!x.children
  const contract=isDerivative(x.kind)
  const fixed=x.manual!=null||(!group&&!contract&&x.lot==null)
  const stats=metrics(r,port.p.target)
  const input=(key,label,v,attrs)=>treeInput(id,key,label+' · '+x.name,v,attrs)
  const toggle=group&&x.children.length?treeButton('toggle',id,folded.has(x)?icon('right'):icon('down'),(folded.has(x)?'Раскрыть ':'Свернуть ')+x.name,'toggle'):'<span class="leafMark"></span>'
  const branchTools=group&&x.children.length?
    treeButton('expand',id,icon('unfold'),'Развернуть всю ветку «'+x.name+'»')+
    treeButton('fold',id,icon('fold'),'Свернуть всю ветку «'+x.name+'»'):''
  const caption=group?x.children.length+' поз.':esc(x.ticker||'Вручную')
  const source=quoteCaption(x.source)
  const details=contract?esc(reportDate(x.expiry)+' · '+source):group?'':esc([source,x.board,x.lot&&!fixed?'Лот '+numPrice(x.price*x.lot):''].filter(Boolean).join(' · '))
  const metric=(key,title)=>`<td data-label="${title}" data-stat="${key}">${stats[key]}</td>`
  const choices=group?treeButton('add',id,icon('plus'),'Добавить в '+x.name):treeButton('edit',id,icon('edit'),'Выбрать бумагу или изменить источник')
  const ownHue=hues.get(group?id:r.parent)
  const parentHue=hues.get(r.parent)??ownHue
  const tone=ownHue==null?'':`data-tinted style="--fill-hue:${ownHue};--accent-hue:${parentHue}"`
  return `<tr ${tone} data-node="${id}"  class="${group?'branch':'leaf'}">
    <td style="--level:${depth}"><div class="nodeTitle">${toggle}${lockButton(r)}<div>${input('name','Название',x.name)}
    ${group?'<span class="branchTools"><span class="allocationLabel">'+allocationLabel(port.allocations.get(id))+'</span>'+branchTools+'</span>':'<small title="'+details+'">'+caption+(details?' · '+details:'')+'</small>'}</div></div></td>
    <td data-label="Цель в группе">${r.member?'—':`<div class="weightBox">${input('weight','Целевая доля в группе, %',asPercent(x.weight),'max="100"')} %</div>`}</td>
    ${metric('actual','Факт в группе')}${metric('global','Цель в портфеле')}
    <td data-label="Лоты">${group||fixed?'—':contract?input('lots','Контрактов, минус для короткой позиции',x.lots,'signed')+'<small>контр.</small>':input('lots','Лотов',x.lots)+'<small>× '+x.lot+(['metals','gold'].includes(x.kind)?' г':' шт.')+'</small>'}</td>
    <td data-label="Цена, ₽">${group||fixed?'—':input('price',contract?'Цена в пунктах':'Цена, ₽',x.price)+(contract?'<small>пунктов</small>':'')}</td>
    ${contract?'<td data-label="Капитал, ₽">'+input('value','Капитал позиции, ₽',x.value)+'<small>капитал</small></td>':fixed?'<td data-label="Оценка, ₽">'+input(x.kind==='stocks'?'manual':'value','Оценка, ₽',r.amount)+'</td>':metric('amount','Стоимость')}
    ${metric('deviation','Отклонение')}${metric('goal','По цели')}
    <td class="treeOps">${choices}${treeButton('move',id,icon('move'),'Переместить '+x.name)}${treeButton('delete',id,icon('trash'),'Удалить '+x.name,'remove')}</td></tr>`
}
function treeHues(port){
  const hues=new Map()
  const groups=port.nodes.filter(r=>r.node.children).sort((a,b)=>a.depth-b.depth)
  const palette=[157,211,38,278,340,95,185,16,243,310,65,125]
  for(const r of groups){
    hues.set(r.id,palette[hues.size]??Math.round(hues.size*137.5)%360)
  }
  return hues
}
function treeBody(port){
  const hues=treeHues(port)
  const visible=new Set([''])
  return orderTree(port).filter(r=>{
    if(!visible.has(r.parent))return false
    if(r.node.children&&expanded.has(r.node))visible.add(r.id)
    return true
  }).map(r=>treeRow(r,port,hues)).join('')
}
// https://www.moex.com/media/logo/logo-ru.svg
const moexLogo=`<svg class="moexLogo" aria-hidden="true" width="154.573242" height="48.000000" viewBox="0 0 154.573 48" fill="none" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs/>
  <path d="M0 48L0 18L29.91 18L29.91 0L77.77 0L77.77 48L0 48ZM27.7 33.02C27.7 27.84 30.69 24.3 35.78 24.3C40.91 24.3 43.86 27.84 43.86 33.02C43.86 38.21 40.86 41.88 35.78 41.88C30.69 41.88 27.7 38.21 27.7 33.02ZM96.23 32C94.01 32 92.72 30.38 92.72 28.27C92.72 26.18 94.01 24.57 96.23 24.57C98.46 24.57 99.76 26.13 99.76 28.27C99.76 30.38 98.46 32 96.23 32ZM105.52 29.49L106.85 29.66C106.54 31.18 105.29 32 103.82 32C101.54 32 100.48 30.38 100.48 28.27C100.48 26.18 101.58 24.57 103.86 24.57C105.25 24.57 106.28 25.24 106.77 26.49L105.46 27.02C105.16 26.26 104.62 25.78 103.77 25.78C102.3 25.78 101.86 26.94 101.86 28.24C101.86 29.57 102.4 30.74 103.86 30.74C104.76 30.78 105.29 30.33 105.52 29.49ZM117.38 32C115.14 32 113.9 30.38 113.9 28.27C113.9 26.18 115.14 24.57 117.38 24.57C119.61 24.57 120.9 26.13 120.9 28.27C120.9 30.38 119.61 32 117.38 32ZM133.08 29.49L134.41 29.66C134.1 31.18 132.85 32 131.38 32C129.1 32 128.03 30.38 128.03 28.27C128.03 26.18 129.16 24.57 131.42 24.57C132.81 24.57 133.84 25.24 134.33 26.49L133.03 27.02C132.72 26.26 132.18 25.78 131.33 25.78C129.86 25.78 129.42 26.94 129.42 28.24C129.42 29.57 129.96 30.74 131.42 30.74C132.37 30.78 132.85 30.33 133.08 29.49ZM84.23 31.9L84.23 24.7L86.78 24.7L88.04 30.65L88.21 30.65L89.33 24.7L91.86 24.7L91.86 31.85L90.53 31.85L90.53 25.96L90.36 25.96L89.23 31.9L86.96 31.9L85.76 25.96L85.58 25.96L85.58 31.9L84.23 31.9ZM107.88 31.85L107.88 24.7L109.21 24.7L109.21 27.48L109.93 27.48L112.12 24.7L113.77 24.7L111.09 28.01L113.85 31.85L112.21 31.85L109.93 28.73L109.21 28.73L109.21 31.85L107.88 31.85ZM121.8 31.85L121.8 24.7L125.05 24.7C126.21 24.7 127.14 25.2 127.14 26.45C127.14 27.3 126.84 27.91 126.08 28.2C126.88 28.41 127.33 29.04 127.33 29.89C127.33 31.18 126.38 31.85 125.14 31.85L121.8 31.85ZM135.49 31.85L135.49 24.7L136.82 24.7L136.82 27.48L137.54 27.48L139.72 24.7L141.37 24.7L138.74 28.06L141.5 31.85L139.85 31.85L137.58 28.73L136.86 28.73L136.86 31.85L135.49 31.85ZM141.69 31.85L144.09 24.7L146.05 24.7L148.46 31.85L147.03 31.85L146.46 30.02L143.6 30.02L143.02 31.85L141.69 31.85ZM15.61 38.52L16.28 38.52L19.41 24.72L25.11 24.72L25.11 41.38L22.13 41.38L22.13 27.62L21.5 27.62L18.46 41.38L13.42 41.38L10.43 27.62L9.81 27.62L9.81 41.48L6.86 41.48L6.86 24.76L12.53 24.76L15.61 38.52ZM62.19 41.42L58.98 41.42L63.98 32.58L59.34 24.72L62.55 24.72L66 30.65L69.38 24.72L72.59 24.72L67.73 32.66L72.9 41.42L69.69 41.42L65.81 34.81L62.19 41.42ZM149.09 31.85L149.39 29.93C149.49 29.3 149.8 28.86 150.38 28.6C149.62 28.27 149.13 27.57 149.13 26.75C149.13 25.42 150.38 24.74 151.58 24.74L154.57 24.74L154.57 31.9L153.24 31.9L153.24 29.13L151.67 29.13C151.05 29.13 150.78 29.35 150.69 30.02L150.38 31.85L149.09 31.85ZM56.89 41.42L46.45 41.42L46.45 24.76L56.89 24.76L56.89 27.66L49.47 27.66L49.47 31.6L55.86 31.6L55.86 34.37L49.47 34.37L49.47 38.52L56.89 38.52L56.89 41.42ZM96.28 30.78C97.76 30.78 98.38 29.66 98.38 28.27C98.38 26.89 97.66 25.82 96.19 25.82C94.72 25.82 94.14 26.94 94.14 28.27C94.1 29.62 94.77 30.78 96.28 30.78ZM117.38 30.78C118.85 30.78 119.48 29.66 119.48 28.27C119.48 26.89 118.76 25.82 117.29 25.82C115.82 25.82 115.24 26.94 115.24 28.27C115.24 29.62 115.9 30.78 117.38 30.78ZM123.13 27.61L124.88 27.61C125.45 27.61 125.89 27.34 125.89 26.75C125.89 26.13 125.49 25.91 124.88 25.91L123.13 25.91L123.13 27.61ZM144 28.82L146.05 28.82L145.17 25.96L144.85 25.96L144 28.82ZM153.33 27.91L153.33 25.96L151.77 25.96C151.05 25.96 150.56 26.18 150.56 26.94C150.56 27.7 151.05 27.91 151.77 27.91L153.33 27.91ZM30.78 33.06C30.78 36.37 32.4 38.93 35.78 38.93C39.17 38.93 40.78 36.37 40.78 33.06C40.78 29.76 39.17 27.21 35.78 27.21C32.34 27.21 30.78 29.76 30.78 33.06ZM123.13 30.65L124.96 30.65C125.58 30.65 126.08 30.42 126.08 29.75C126.08 29.09 125.62 28.82 124.96 28.82L123.13 28.82L123.13 30.65ZM84.23 41.46L84.23 34.26L89.46 34.26L89.46 35.52L85.58 35.52L85.58 36.96L87.49 36.96C88.91 36.96 89.77 37.57 89.77 39.14C89.77 40.61 88.87 41.46 87.49 41.46L84.23 41.46ZM90.62 41.42L90.62 34.26L91.96 34.26L91.96 40.21L92.18 40.21L94.01 34.26L96.5 34.26L96.5 41.42L95.17 41.42L95.17 35.48L94.94 35.48L93.16 41.42L90.62 41.42ZM97.76 41.42L97.76 34.26L100.74 34.26C102.21 34.26 103.24 35.16 103.24 36.68C103.24 38.2 102.21 39.09 100.74 39.09L99.09 39.09L99.09 41.42L97.76 41.42ZM103.29 41.42L105.52 37.62L103.33 34.26L104.93 34.26L106.58 37.09L107.12 37.09L107.12 34.26L108.46 34.26L108.46 37.09L109 37.09L110.6 34.26L112.21 34.26L110.02 37.62L112.25 41.42L110.69 41.42L109 38.29L108.46 38.29L108.46 41.42L107.12 41.42L107.12 38.29L106.58 38.29L104.89 41.42L103.29 41.42ZM112.56 41.42L114.97 34.26L116.93 34.26L119.34 41.42L117.92 41.42L117.33 39.58L114.48 39.58L113.9 41.42L112.56 41.42ZM99.09 37.89L100.74 37.89C101.45 37.89 101.9 37.35 101.9 36.64C101.9 35.91 101.5 35.48 100.74 35.48L99.09 35.48L99.09 37.89ZM114.88 38.38L116.93 38.38L116.04 35.52L115.73 35.52L114.88 38.38ZM85.58 40.17L87.32 40.17C87.98 40.17 88.48 39.81 88.48 39.14C88.48 38.48 87.98 38.16 87.32 38.16L85.58 38.16L85.58 40.17Z" fill="#FF0508" fill-opacity="1.000000" fill-rule="evenodd"/>
</svg>`
function quoteButton(){
  const label=ui.refreshingQuotes?'Загружаем цены MOEX…':'Обновить цены MOEX'
  return `<span class="quoteTools"><button type="button" class="light" id="moex" title="${label}" aria-label="${label}" ${ui.refreshingQuotes?'disabled':''}>${icon('refresh')}Обновить ${moexLogo}</button><button type="button" class="light" id="manualQuotes" title="Обновить цены вручную" aria-label="Обновить цены вручную" ${ui.refreshingQuotes?'disabled':''}>${icon('edit')}Вручную</button></span>`
}
function treeSummary(port){
  const {p,total}=port
  const updated=p.updated?String(p.updated).replace('T',' ').replace(/^(\d{4})-(\d{2})-(\d{2})/,'$3.$2.$1'):''
  return cards(['Стоимость портфеля',rub(total),port.leaves.length+' активов<br>'+(ui.refreshingQuotes?'Обновление…':esc(updated)||'Нет обновлений')+quoteButton()],
    ['Цель портфеля, ₽',treeInput('','target','Цель портфеля, ₽',p.target),'Осталось '+rub(Math.max(0,p.target-total))],
    ['Пополнение, ₽',treeInput('','deposit','Пополнение для ребалансировки, ₽',p.deposit),'Для расчёта ребалансировки'],
    ['Цель достигнута на',pct(total/p.target),p.target>0?`<progress class="targetProgress" max="${p.target}" value="${Math.min(p.target,total)}" aria-label="Цель достигнута на"></progress>`:''])
}
function contractSummary(port){
  const contracts=port.leaves.filter(r=>isDerivative(r.node)).map(r=>r.node)
  if(!contracts.length)return ''
  return section('Срочный рынок',table(['Контракт','Последний день торгов','Позиция','Вход, пт.','Цена, пт.','Шаг','Цена шага','Результат, оценка','Капитал'],contracts.map(x=>[
    esc(x.name)+'<small>'+esc(x.ticker)+(x.option?' · '+(x.option==='C'?'Call':'Put')+' '+num(x.strike):'')+'</small>',
    esc(reportDate(x.expiry))+(x.expiry<today?'<small class="neg">Торги завершены</small>':''),x.lots,
    num(x.entry),num(x.price),num(x.step),numPrice(x.stepPrice),signed(contractResult(x)),rub(x.value)
  ]))+'<p>Оценка изменения цены от входа по текущей стоимости шага. Без комиссий, фандинга и поправок клиринга. В портфеле учитывается только указанный вручную капитал.</p>')
}
function legendSide(port,current,rows,action){
  const path=current?.id??''
  const title=current?.node.name??'Портфель'
  const editButton=r=>treeButton('edit',r.id,icon('edit'),'Изменить «'+r.node.name+'»','legendEdit')
  return `<div class="sunSide">
    <div class="sunSummary"><b>${esc(title)}</b><strong>${rub(current?.amount??port.total)}</strong>${allocationLabel(port.allocations.get(path))}${current?lockButton(current)+editButton(current):''}</div>
    ${portfolioLegend(rows,action,lockButton,editButton)}
    ${treeButton('add',path,icon('plus')+' Добавить сюда','Добавить в '+title,'light')}
    <small>${current?.node.compound?'У позиций общая цель. Внутри показаны фактические доли.':'Нажмите на категорию, чтобы открыть её состав.'}</small></div>`
}
function sunburst(port){
  const nodes=new Map(port.nodes.map(r=>[r.id,r]))
  const children=new Map()
  for(const r of port.nodes){
    if(!children.has(r.parent))children.set(r.parent,[])
    children.get(r.parent).push(r)
  }
  if(!nodes.get(ui.sunPath)?.node.children)ui.sunPath=''
  const current=nodes.get(ui.sunPath)
  const total=current?.amount??port.total
  const title=current?.node.name??'Портфель'
  const target=ui.sunMode==='target'
  const compare=ui.sunMode==='compare'
  const share=r=>(target||compare)&&!r.member?r.node.weight:r.actual||0
  for(const rows of children.values())rows.sort((a,b)=>share(b)-share(a)||b.amount-a.amount)
  const rows=children.get(ui.sunPath)||[]
  const crumbs=portfolioTrail(nodes,current,'sun')
  const modes=[['actual','Факт'],['target','Цель'],['compare','Факт и цель']]
  const buttons=modes.map(([id,label])=>`<button data-scale="${id}" aria-pressed="${ui.sunMode===id}">${label}</button>`).join('')
  const figure=compare?targetFigure(port,current,rows):hierarchyFigure(port,current,children,share,target,total,title)
  return `<div class="sunHead"><div class="flowModes">${buttons}</div>${crumbs}</div>
    <div class="sunGrid">${figure}${legendSide(port,current,rows,'sun')}</div><div id="ringTip" role="tooltip" hidden></div>`
}
function hierarchyFigure(port,current,children,share,target,total,title){
  const depth=current?current.depth+1:0
  const color=(h,level,i)=>`hsl(${h} ${level?43:53}% ${level?56+level*6+(i%3)*5:39}%)`
  const layers=Math.min(3,Math.max(1,...port.nodes.filter(r=>(!ui.sunPath||r.id.startsWith(ui.sunPath+'.'))&&(!target||!r.member||r.parent===ui.sunPath)).map(r=>r.depth+1-depth)))
  const width=196/layers
  const sectors=[]
  let hasDeeper=false
  function draw(parent,start,span,level,baseHue,parentShare=1){
    const group=children.get(parent)||[]
    const divisor=Math.max(1,sum(group,share))
    let cursor=start
    group.forEach((r,i)=>{
      const size=span*share(r)/divisor
      if(!(size>0))return
      const end=cursor+size,mid=cursor+size/2
      const h=level?baseHue+(i%5-2)*5:portfolioHue(r)
      const inner=99+level*width,outer=inner+width
      const radius=(inner+outer)/2
      const name=r.node.name,short=r.node.ticker||name
      const text=short.length*8+15<size*radius?short:''
      const angle=mid*180/Math.PI
      const label=text?`<text transform="translate(${300+radius*Math.sin(mid)} ${300-radius*Math.cos(mid)}) rotate(${angle+(angle>90&&angle<270?180:0)})" fill="${level?'#152f34':'white'}">${esc(text)}</text>`:''
      const deeper=level===2&&r.node.children?.length>0&&!(target&&r.node.compound)
      const hint=deeper?' · Есть вложенные уровни':''
      const relative=target&&!r.member?parentShare*r.node.weight:r.amount/total
      const detail=(target&&!r.member?'Цель':'Доля')+(current?' в открытой категории':' в портфеле')
      sectors.push(`<path d="${sunSector(cursor,end,inner,outer)}" fill="${color(h,level,i)}" data-sun="${r.id}" data-preview="${esc(name)}" data-sum="${rub(r.amount)}" data-share="${detail} ${pct(relative)}${hint}" role="button" tabindex="0" aria-label="${esc(name)} · ${pct(relative)} · ${rub(r.amount)}${hint}"></path>${label}`)
      if(deeper){
        hasDeeper=true
        sectors.push(`<path class="sunMore" aria-hidden="true" d="${sunSector(cursor,end,outer+3,outer+10)}"/>`)
      }
      if(r.node.children&&!(target&&r.node.compound)&&level+1<layers)draw(r.id,cursor,size,level+1,h,relative)
      cursor=end
    })
  }
  draw(ui.sunPath,0,2*Math.PI,0,0)
  const portfolioShare=current?(target?current.target:total/port.total):1
  const center=`<small>${esc(title)}</small><b>${target?pct(portfolioShare):rub(Math.round(total))}</b>`+
    (current?`<small>${target?'от портфеля':pct(portfolioShare)+' портфеля'}</small>`:'')
  return `<div class="sunFigure"><div class="sunChart"><svg viewBox="${hasDeeper?'-10 -10 620 620':'0 0 600 600'}" aria-label="Структура портфеля по уровням">${sectors.join('')}</svg>
    ${portfolioCenter(current,center)}</div>
    <div class="sunNote"><small>Кольца показывают до трёх уровней.${current?' Нажмите на центр, чтобы вернуться.':''}</small>
    ${hasDeeper?'<small class="sunMoreKey">Внешняя дуга отмечает скрытые уровни. Нажмите на сектор, чтобы их открыть.</small>':''}</div></div>`
}
function openSun(id){
  const node=treeNode(dataset.data.portfolio,id)
  hideRingTip()
  if(!node.children)return performTree('edit',id)
  const restore=id===ui.sunPath?captureListPosition('.sunRows'):null
  ui.sunPath=id
  $('sunView').innerHTML=sunburst(portfolio())
  restore?.()
}
document.addEventListener('keydown',e=>{
  if(e.target.matches('path[data-sun]')&&['Enter',' '].includes(e.key)){
    e.preventDefault()
    openSun(e.target.dataset.sun)
  }
})
document.addEventListener('click',e=>{
  if(e.target.closest('#manualQuotes'))return openManualQuotes()
  if(e.target.closest('#closeQuotes'))return modal.close()
  const target=e.target.closest('[data-sun],[data-scale]')
  if(!target)return
  const {sun,scale}=target.dataset
  if(scale){ui.sunMode=scale;openSun(ui.sunPath)}
  else{
    // Do not restore pointer focus to an SVG bounding box when the dialog closes.
    if(e.detail>0&&target.matches('path[data-sun]'))target.blur()
    openSun(sun)
  }
})
export function redrawManualQuotes(){
  const restore=captureListPosition('#manualRows .scroll')
  $('manualRows').innerHTML=manualAssets(portfolio())
  restore()
}
function openManualQuotes(){
  ui.editing={kind:'manualQuotes'}
  modal.innerHTML=`<div id="quoteEditor">
    <div class="quoteHead"><h2>Обновить цены вручную</h2><button type="button" class="light" id="closeQuotes" aria-label="Закрыть" title="Закрыть" autofocus>${icon('close')}</button></div>
    <small>Изменения сохраняются при выходе из поля. Enter переводит к следующей позиции.</small>
    <div id="manualRows"></div><small id="quoteStatus" aria-live="polite"></small>
  </div>`
  redrawManualQuotes()
  modal.addEventListener('close',()=>{
    if(!$('quoteEditor'))return
    modal.replaceChildren()
    if(ui.page===6)drawTree()
  },{once:true})
  modal.showModal()
}
function manualAssets(port){
  const names=new Map([['','Портфель']])
  for(const r of port.nodes)if(r.node.children){
    names.set(r.id,(r.parent?names.get(r.parent)+' / ':'')+r.node.name)
  }
  const rows=port.leaves.filter(r=>!hasMarketQuote(r.node))
  if(!rows.length)return '<p>Цены всех позиций обновляются через MOEX.</p>'
  const fixed=x=>x.manual!=null||x.lot==null
  const headers=['Актив','Категория','Количество','Цена или оценка, ₽','Стоимость, ₽']
  return reportTable('manual',headers,rows,r=>{
    const x=r.node
    return [x.name,names.get(r.parent),fixed(x)?null:x.lots*x.lot,fixed(x)?r.amount:x.price,r.amount]
  },r=>{
    const x=r.node,whole=fixed(x),field=whole?(x.kind==='stocks'?'manual':'value'):'price'
    const label=whole?'Вся позиция':'За единицу'
    return `<tr data-node="${r.id}">
      <td data-label="Актив"><b>${esc(x.name)}</b></td>
      <td data-label="Категория">${esc(names.get(r.parent))}</td>
      <td data-label="Количество">${whole?'—':num(x.lots*x.lot)+(x.lot>1?'<small>'+x.lots+' × '+x.lot+'</small>':'')}</td>
      <td data-label="Цена или оценка, ₽"><label>${label}${treeInput(r.id,field,label+', ₽ · '+x.name,whole?r.amount:x.price)}</label></td>
      <td data-label="Стоимость, ₽" data-stat="amount">${rub(r.amount)}</td></tr>`
  },(heads,ordered,cells)=>`<div class="scroll"><table class="manualTable">
    <thead><tr>${heads.map((h,i)=>'<th>'+sortHeading('manual',i,h)+'</th>').join('')}</tr></thead>
    <tbody>${ordered.map(r=>cells(r.item)).join('')}</tbody>
    <tfoot><tr><td colspan="4">Итого по списку</td><td id="manualTotal">${rub(sum(rows,r=>r.amount))}</td></tr></tfoot>
  </table></div>`)
}
function assetSearch(){
  return `<div class="assetSearch">${icon('search')}
    <input id="assetQuery" type="search" autocomplete="off" placeholder="Название, тикер, ISIN или категория"
      role="combobox" aria-label="Поиск по активам портфеля" aria-keyshortcuts="/" aria-autocomplete="list" aria-expanded="false" aria-controls="assetMatches">
    <div id="assetMatches" role="listbox" aria-label="Найденные активы" hidden></div></div>`
}
function closeAssetSearch(){
  const field=$('assetQuery')
  if(!field)return
  field.removeAttribute('aria-activedescendant')
  field.setAttribute('aria-expanded','false')
  $('assetMatches').hidden=true
}
function searchHoldings(field){
  if(!field.value.trim())return closeAssetSearch()
  const matches=findHoldings(portfolio(),field.value)
  const list=$('assetMatches')
  list.innerHTML=matches.map(({node,id,path,amount},i)=>{
    const code=[node.ticker,node.isin!==node.ticker?node.isin:''].filter(Boolean).join(' · ')
    return `<button type="button" role="option" tabindex="-1" aria-selected="${i===0}" id="assetHit${i}" data-asset-hit="${id}">
      <span><b>${esc(node.name)}</b>${code?' <small>'+esc(code)+'</small>':''}
      <small>${esc(path.join(' / ')||'Портфель')}</small></span><b>${rub(amount)}</b></button>`
  }).join('')||'<small role="status">В портфеле ничего не найдено</small>'
  if(matches.length)field.setAttribute('aria-activedescendant','assetHit0')
  else field.removeAttribute('aria-activedescendant')
  field.setAttribute('aria-expanded','true')
  list.hidden=false
  list.scrollTop=0
}
function showHolding(id){
  ui.sunPath=parentPath(id)
  performTree('locate',id)
}
document.addEventListener('input',e=>{
  if(e.target.id==='assetQuery')searchHoldings(e.target)
})
document.addEventListener('focusin',e=>{
  if(e.target.id==='assetQuery')searchHoldings(e.target)
  else if(!e.target.closest('.assetSearch'))closeAssetSearch()
})
document.addEventListener('click',e=>{
  const hit=e.target.closest('[data-asset-hit]')
  if(hit)return showHolding(hit.dataset.assetHit)
  if(!e.target.closest('.assetSearch'))closeAssetSearch()
})
document.addEventListener('keydown',e=>{
  if(ui.page!==6||modal.open||e.isComposing)return
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select,[contenteditable]')){
    e.preventDefault()
    $('assetQuery').focus()
    $('assetQuery').select()
    return
  }
  if(e.target.id!=='assetQuery')return
  const list=$('assetMatches')
  if(e.key==='Escape'){
    e.preventDefault()
    e.target.value=''
    return closeAssetSearch()
  }
  if(list.hidden||!['Enter','ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  const current=list.querySelector('[aria-selected=true]')
  if(!current)return
  if(e.key==='Enter')return showHolding(current.dataset.assetHit)
  const next=e.key==='ArrowDown'?current.nextElementSibling||list.firstElementChild:current.previousElementSibling||list.lastElementChild
  current.setAttribute('aria-selected','false')
  next.setAttribute('aria-selected','true')
  e.target.setAttribute('aria-activedescendant',next.id)
  next.scrollIntoView({block:'nearest'})
})
function holdings(){
  const port=portfolio()
  const tools=`<span class="branchTools">${treeButton('expand','',icon('unfold'),'Развернуть всё')}${treeButton('fold','',icon('fold'),'Свернуть всё')}</span>`
  const heading=`<div class="treeHeading">${sortHeading('tree',0,'Категория / актив')}${tools}</div>`
  return `<div id="treeSummary">${treeSummary(port)}</div>
  <section class="treePanel">
    <div class="treeBar"><h2>Структура портфеля</h2><button class="light" id="jumpPositions">К позициям</button>${assetSearch()}</div>
    <div id="sunView">${sunburst(port)}</div>
  </section>
  <section class="treePanel">
    <div class="treeBar"><h2>Позиции портфеля</h2><small id="treeStatus">Сохранено</small>
    <button class="light" id="retryTree" hidden>Повторить</button>
    <button class="light" id="undoTree" ${historyTree.length?'':'disabled'}>${icon('undo')} Отменить</button>
    ${treeButton('add','',icon('plus')+' Добавить','Добавить в портфель')}</div>
    <div class="allocations" id="allocations" aria-live="polite">${allocationSummary(port)}</div>
    <div class="treeHint"><small>Нажмите на значение для правки. Enter или выход из поля сохраняет его. Меняется только выбранная доля.</small></div>
    <div class="mobileTreeHeading">${heading}</div><div id="treeScroll"><table class="treeTable">
    <thead><tr>${['Категория / актив','Цель<br>в группе','Факт<br>в группе','Цель<br>в портфеле','Лоты','Цена, ₽','Стоимость, ₽','Отклонение','По цели, ₽',''].map((h,i)=>'<th>'+(i===0?heading:sortHeading('tree',i,h))+'</th>').join('')}</tr></thead>
    <tbody>${treeBody(port)}</tbody></table></div>
    <small>Отклонение = стоимость позиции − сумма по цели. Минус означает недобор, плюс — превышение цели.</small>
  </section><div id="contractReport">${contractSummary(port)}</div>`
}
function updateMetrics(previewTarget){
  const restore=captureListPosition('.sunRows,#contractReport .scroll')
  const port=portfolio()
  if(previewTarget!==undefined)port.p.target=previewTarget
  $('allocations').innerHTML=allocationSummary(port)
  const lookup=new Map(port.nodes.map(row=>[row.id,row]))
  for(const row of document.querySelectorAll('[data-node]')){
    const r=lookup.get(row.dataset.node)
    const stats=metrics(r,port.p.target)
    for(const cell of row.querySelectorAll('[data-stat]'))cell.innerHTML=stats[cell.dataset.stat]
    if(r.node.children)row.querySelector('.allocationLabel').innerHTML=allocationLabel(port.allocations.get(r.id))
  }
  if(previewTarget===undefined)for(const input of document.querySelectorAll('input[data-field]')){
    input.defaultValue=input.value
  }
  // Keep the focused input in the DOM while tabbing between fields.
  const template=document.createElement('div')
  template.innerHTML=treeSummary(port)
  for(const [i,card] of [...$('treeSummary').querySelectorAll('article')].entries()){
    const updated=template.querySelectorAll('article')[i]
    if(!card.querySelector('input'))card.innerHTML=updated.innerHTML
    else card.lastElementChild.textContent=updated.lastElementChild.textContent
  }
  if($('manualTotal'))$('manualTotal').textContent=rub(sum(port.leaves.filter(r=>!hasMarketQuote(r.node)),r=>r.amount))
  if(previewTarget===undefined){
    const view=$('sunView')
    const fresh=document.createElement('div')
    fresh.innerHTML=sunburst(port)
    for(const selector of ['.sunFigure','.sunSummary','.sunCrumbs','.portfolioLegend']){
      view.querySelector(selector).replaceWith(fresh.querySelector(selector))
    }
  }
  $('contractReport').innerHTML=contractSummary(port)
  restore()
}
function commitInline(input){
  const {path,field}=input.dataset
  const node=treeNode(dataset.data.portfolio,path)
  const v=field==='name'?input.value.trim():input.valueAsNumber
  if(!input.checkValidity()||v===''){
    input.value=field==='weight'?asPercent(node.weight):node[field]
    if(field==='target')updateMetrics()
    toast('Проверьте значение. Изменение отменено.')
    return
  }
  if(field==='name')input.value=v
  changeTree(root=>{
    node[field]=field==='weight'?v/100:v
    if(field==='price'){
      node.source='Вручную'
      const caption=input.closest('tr').querySelector('.nodeTitle small')
      if(caption)caption.textContent=isDerivative(node.kind)?node.ticker+' · '+reportDate(node.expiry)+' · Вручную':(node.ticker||'Вручную')+' · Лот '+numPrice(node.price*node.lot)
      if(caption)caption.title='Вручную'
    }
    if(['bonds','metals','gold','custom'].includes(node.kind)&&node.lot!=null)node.value=+(node.price*node.lots*node.lot).toFixed(6)
  },false)
}
document.addEventListener('input',e=>{
  const input=e.target
  if(input.dataset.field==='target')updateMetrics(input.validity.valid?input.valueAsNumber:dataset.data.portfolio.target)
})
document.addEventListener('change',e=>{
  if(e.target.dataset.field)commitInline(e.target)
})
document.addEventListener('keydown',e=>{
  if(!e.target.dataset.field)return
  if(e.key==='Escape'){
    if(e.target.closest('#quoteEditor'))e.preventDefault()
    e.target.value=e.target.defaultValue
    if(e.target.dataset.field==='target')updateMetrics()
  }
  if(e.key==='Enter'&&e.target.closest('.manualTable')){
    e.preventDefault()
    if(!e.target.reportValidity())return
    const row=e.target.closest('tr')
    const next=(e.shiftKey?row.previousElementSibling:row.nextElementSibling)?.querySelector('input')
    e.target.blur()
    if(next){next.focus();next.select()}
  }else if(['Enter','Escape'].includes(e.key))e.target.blur()
})
function insertTree(root,path,x){
  const list=treeList(root,path)
  if(!list.length)x.weight=1
  list.push(x)
  folded.delete(treeNode(root,path))
}
function removeTree(root,path){
  const list=treeList(root,parentPath(path))
  const [item]=list.splice(Number(path.split('.').at(-1)),1)
  return item
}
function menu(path,title,items){
  modal.innerHTML='<div class="treeMenu"><h2>'+esc(title)+'</h2>'+items+
    '<button id="cancel" class="light">Отмена</button></div>'
  if(!modal.open)modal.showModal()
}
function categoryEditor(path,create=false){
  const node=treeNode(dataset.data.portfolio,path)
  const initial=create?(node.children.length?0:100):asPercent(node.weight)
  ui.editing={kind:'portfolioCategory'}
  modal.innerHTML=`<form id="rowForm"><h2>${create?'Новая категория':node.compound?'Составной актив':'Категория'}</h2>
    <div class="fields"><label>Название<input name="categoryName" required pattern=".*\\S.*" value="${create?'':esc(node.name)}"></label>
    <label>Цель в группе, %<input name="weight" type="number" step="any" min="0" max="100" required value="${initial}"></label></div>
    <footer><button type="button" class="light" id="cancel">Отмена</button><button>Сохранить</button></footer></form>`
  const form=$('rowForm')
  form.onsubmit=e=>{
    e.preventDefault()
    e.stopPropagation()
    const name=form.elements.categoryName.value.trim()
    const percent=form.elements.weight.valueAsNumber
    const weight=!create&&percent===initial?node.weight:percent/100
    changeTree(()=>{
      if(create){
        node.children.push({name,weight,children:[]})
        folded.delete(node)
      }else Object.assign(node,{name,weight})
    })
    modal.close()
    if(create)openSun((path?path+'.':'')+(node.children.length-1))
  }
  modal.showModal()
  form.elements.categoryName.select()
}
function startNode(path,kind){
  const root=dataset.data.portfolio
  const created=kind==='category'?{name:'Новая категория',weight:0,children:[]}:
    {name:'Новый актив',kind:'custom',weight:0,value:0}
  changeTree(()=>insertTree(root,path,created))
  const id=portfolio().nodes.find(r=>r.node===created).id
  const title=document.querySelector('[data-node="'+id+'"] [data-field=name]')
  title.focus()
  title.select()
}
function chooseMembers(path,node){
  const options=node.children.map((x,i)=>x.children?'':`<label><input type="checkbox" value="${i}" data-member>
    <span>${esc(x.name)}</span><b>${pct(x.weight)}</b></label>`).join('')
  menu(path,'Составной актив',
    '<label>Название<input id="compoundName" placeholder="Например, Сбербанк" autocomplete="off"></label>'+
    '<p>Задайте общую цель для нескольких позиций. Пропорции внутри актива свободные.</p>'+
    (options?'<div class="memberList">'+options+'</div><small>Целевые доли выбранных позиций складываются. Можно добавить бумаги позже.</small>':'')+
    '<div id="compoundError" role="alert"></div>'+treeButton('combine',path,'Создать составной актив','Создать составной актив'))
  $('compoundName').focus()
}
function combineMembers(parent,chosen,name){
  const children=parent.children.filter((x,i)=>chosen.has(i))
  const weight=sum(children,x=>x.weight)
  if(weight>1+1e-7)throw Error('Суммарная доля превышает 100%')
  const item={name,compound:true,weight:Math.min(1,weight),children}
  const index=children.length?parent.children.indexOf(children[0]):parent.children.length
  parent.children=parent.children.filter((x,i)=>!chosen.has(i))
  if(!parent.children.length&&!children.length)item.weight=1
  parent.children.splice(index,0,item)
  expanded.add(parent)
  expanded.add(item)
  return item
}
function performTree(op,path){
  const root=dataset.data.portfolio, node=treeNode(root,path)
  if(op==='lock'){
    if(node.locked)changeTree(()=>delete node.locked)
    else changeTree(()=>{node.locked=true})
    return
  }
  if(op==='locate'){
    let cursor=node.children?path:parentPath(path)
    while(cursor){
      folded.delete(treeNode(root,cursor))
      cursor=parentPath(cursor)
    }
    drawTree()
    const row=document.querySelector('[data-node="'+path+'"]')
    row.scrollIntoView({block:'center'})
    if(node.children)row.querySelector('[data-field=name]').focus({preventScroll:true})
    else{
      row.tabIndex=-1
      row.focus({preventScroll:true})
    }
  }else if(op==='toggle'){
    if(folded.has(node))folded.delete(node)
    else folded.add(node)
    drawTree()
  }else if(op==='fold'||op==='expand'){
    function setBranch(group){
      if(op==='fold')expanded.delete(group)
      else expanded.add(group)
      for(const child of group.children)if(child.children)setBranch(child)
    }
    setBranch(node)
    drawTree()
  }else if(op==='add'){
    menu(path,'Добавить в «'+(node.name||'Портфель')+'»',
      [['category','Категорию'],['compound','Составной актив · общая цель'],['stocks','Акцию или фонд'],['bonds','Облигацию · ОФЗ и другие выпуски'],['metals','Драгметаллы · GLDRUB и другие'],['futures','Фьючерс'],['options','Опцион'],['custom','Актив']]
        .filter(([k])=>!node.compound||isAsset(k))
        .map(([k,label])=>treeButton('new-'+k,path,label,label,'light')).join(''))
  }else if(op==='new-compound'){
    chooseMembers(path,node)
  }else if(op==='combine'){
    const name=$('compoundName').value.trim()
    const chosen=new Set(Array.from(modal.querySelectorAll('[data-member]:checked'),el=>+el.value))
    if(!name){$('compoundError').textContent='Укажите название';return}
    let created
    try{changeTree(()=>{created=combineMembers(node,chosen,name)})}
    catch(error){$('compoundError').textContent=error.message;return}
    modal.close()
    openSun(portfolio().nodes.find(r=>r.node===created).id)
  }else if(op.startsWith('new-')){
    modal.close()
    const kind=op.slice(4)
    if(isAsset(kind))openRow(kind,undefined,false,path)
    else if(path===ui.sunPath&&path)categoryEditor(path,true)
    else startNode(path,kind)
  }else if(op==='edit'){
    if(node.children)return categoryEditor(path)
    openRow(node.kind==='gold'?'metals':node.kind,path.split('.').at(-1),false,parentPath(path))
  }else if(op==='delete'){
    menu(path,'Удалить «'+node.name+'»?',(node.children?.length?'<p>Будут удалены все вложенные категории и активы.</p>':'')+
      '<p>Доли остальных позиций останутся прежними.</p>'+treeButton('confirm',path,'Удалить','Удалить','red'))
  }else if(op==='confirm'){
    modal.close()
    changeTree(()=>removeTree(root,path))
  }else if(op==='move'){
    movingPath=path
    const options=[{id:'',node:{name:'Портфель'},depth:-1},...portfolio().nodes.filter(r=>r.node.children)]
      .filter(r=>!(node.children&&r.node.compound)&&r.id!==path&&!r.id.startsWith(path+'.')&&r.id!==parentPath(path))
    menu(path,'Куда переместить «'+node.name+'»?',
      '<p>В составном активе действует общая цель. В обычной категории используется индивидуальная доля позиции. Доли соседних строк не изменятся.</p>'+
      (options.map(r=>treeButton('destination',r.id,'　'.repeat(r.depth+1)+esc(r.node.name),r.node.name,'light')).join('')||'<p>Создайте другую категорию.</p>'))
  }else if(op==='destination'){
    modal.close()
    changeTree(()=>{
      const x=removeTree(root,movingPath)
      x.weight??=0
      node.children.push(x)
      folded.delete(node)
    })
  }
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  if(btn.dataset.tree)performTree(btn.dataset.tree,btn.dataset.path)
  if(btn.id==='retryTree')persistTree()
  if(btn.id==='undoTree'&&historyTree.length){
    const previous=historyTree.pop()
    changeTree(root=>{
      for(const key of Object.keys(root))delete root[key]
      Object.assign(root,previous)
    },true,false)
  }
})
export { allocationLabel, changeTree, drawTree, expanded, folded, historyTree, holdings, metrics, parentPath, sunburst, treeDirty, treeList, treeNode, treeSummary }
