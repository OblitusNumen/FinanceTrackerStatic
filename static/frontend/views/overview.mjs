import {budgetPace,budgetSummary,dashboardHeading,dashboardMetrics,goalsSummary,dailySummary} from './home-summary.mjs'
import {overviewBar} from '../home-options.mjs'
import { balances, capitalPeriod, revaluation, snapshots } from '../domain/capital.mjs'
import { dataset, ui } from '../state.mjs'
import { portfolio } from '../domain/portfolio.mjs'
import { $, esc, num, pct, rub } from '../components/format.mjs'
import { icon } from '../components/icons.mjs'
import { parentPath, treeNode } from '../tree.mjs'
import { overviewRange, reportDate, monthLabel, shift, today } from '../domain/periods.mjs'
import { flow, periodFlow } from '../domain/cashflow.mjs'
import { section } from '../components/layout.mjs'
import { exponentialFit } from '../analytics/trends.mjs'
import { render } from '../render.mjs'
import { toast } from '../components/feedback.mjs'
import { compactTrades } from './rebalance.mjs'

let customRange=null

const snapshot=()=>snapshots().filter(x=>x.date.slice(0,7)<=ui.m).at(-1)
const colors=['#19836c','#719cda','#ec9858','#284268']
const dot=i=>`<i class="dot" style="background:${colors[i]}"></i>`
function portfolioRing(){
  const port=portfolio()
  const current=port.nodes.find(r=>r.id===ui.ringPath&&r.node.children)
  ui.ringPath=current?.id||''
  const total=current?.amount??port.total
  const rows=port.nodes.filter(r=>r.parent===ui.ringPath).sort((a,b)=>b.amount-a.amount)
  let offset=0
  const color=i=>colors[i]||'hsl('+((i*137)%360)+' 45% 53%)'
  const preview=({node,amount})=>`data-preview="${esc(node.name)}" data-sum="${rub(amount)}" data-share="${pct(amount/total)}"`
  const circles=rows.map(({node,id,amount},i)=>{
    if(!amount||!total)return ''
    const length=100*amount/total
    const arc=`<circle cx="90" cy="90" r="75" pathLength="100" stroke="${color(i)}" ${preview(rows[i])} stroke-dasharray="${length} ${100-length}" stroke-dashoffset="${-offset}" ${node.children?'data-ring="'+id+'"':''}></circle>`
    offset+=length
    return arc
  }).join('')
  const legend=rows.map(({node,id,amount},i)=>{
    const tag=node.children?'button':'div'
    return `<${tag} class="slice" ${preview(rows[i])} ${node.children?'data-ring="'+id+'"':''}><span><i class="dot" style="background:${color(i)}"></i>${esc(node.name)}${node.children?icon('right'):''}</span><b>${pct(amount/total)}</b></${tag}>`
  }).join('')
  return `<div class="donut"><svg viewBox="0 0 180 180" fill="none" stroke-width="23"><circle cx="90" cy="90" r="75" stroke="#edf2ef"/>${circles}</svg>
    <div class="ringCenter">
      <small>${esc(current?.node.name??'Портфель')}</small><b>${rub(total)}</b>
      ${current?'<button class="light" data-ring="'+parentPath(ui.ringPath)+'">'+icon('back')+' Назад</button>':''}
    </div></div>${legend||'<small>Категория пуста</small>'}<div id="ringTip" role="tooltip" hidden></div>`
}
function hideRingTip(){
  const tip=$('ringTip')
  if(tip)tip.hidden=true
}
for(const type of ['pointerover','pointermove','focusin'])document.addEventListener(type,e=>{
  const target=e.target.closest('[data-preview]')
  if(!target)return
  const tip=$('ringTip')
  const {preview,sum,share}=target.dataset
  const text=preview+' · '+sum+' · '+share
  if(tip.textContent!==text)tip.textContent=text
  tip.hidden=false
  const rect=type==='focusin'?target.getBoundingClientRect():null
  const x=rect?rect.left:e.clientX,y=rect?rect.bottom:e.clientY
  const w=tip.offsetWidth,h=tip.offsetHeight
  tip.style.left=Math.max(8,x+w+22>innerWidth?x-w-14:x+14)+'px'
  tip.style.top=Math.max(8,y+h+22>innerHeight?(rect?.top??y)-h-14:y+14)+'px'
})
for(const type of ['pointerout','focusout','pointercancel'])document.addEventListener(type,e=>{
  if(e.target.closest('[data-preview]'))hideRingTip()
})
window.addEventListener('scroll',hideRingTip,true)
window.addEventListener('blur',hideRingTip)
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideRingTip()})
const flowModes={stack:'Доходы и расходы',result:'Итоги'}
const flowKeys={
  income:['Доходы','#19836c'],expense:['Расходы','#df8043'],capitalFlow:['Поток от капитала','#8261c3'],
  net:['Операционный поток','#080810'],revaluation:['Переоценка','#247ba3'],change:['Изменение капитала','#c28415']
}
function flowBars(f,mode){
  const bar=(key,slot,base=0,value=f[key])=>({key,slot,base,value})
  if(mode==='result')return [bar('net',0),bar('capitalFlow',1),bar('revaluation',2),bar('change',3)]
  return [
    bar('income',0),bar('expense',0,0,-f.expense),
    bar('capitalFlow',0,f.capitalFlow<0?-f.expense:f.income),
    {...bar('net',0),marker:true},bar('change',1)
  ]
}
function flowChart(){
  const range=overviewRange(ui.m,ui.overviewPeriod,customRange)
  const endDate=range.end>today?today:range.end
  const closing=new Date(Date.parse(endDate)+86400000).toISOString().slice(0,10)
  const totals=new Map(snapshots().filter(r=>r.date<=today&&r.date<=closing).map(r=>[r.date,r.total]))
  const series=Array.from({length:12},(_,i)=>{
    const month=shift(endDate.slice(0,7),i-11),start=totals.get(month+'-01'),end=totals.get(shift(month,1)+'-01')
    const f={month,...flow(month,endDate),change:start==null||end==null?null:end-start}
    f.revaluation=revaluation(f.change,f.net,f.capitalFlow)
    return {...f,bars:flowBars(f,ui.flowMode)}
  })
  const slots=1+Math.max(...series[0].bars.map(b=>b.slot))
  const keys=series[0].bars.map(b=>b.key)
  const values=series.flatMap(f=>f.bars.filter(b=>b.value!=null).flatMap(b=>[b.base,b.base+b.value]))
  const min=Math.min(0,...values),max=Math.max(0,...values)
  const raw=(max-min||1)/5, unit=10**Math.floor(Math.log10(raw))
  const step=Math.max(.01,[1,2,2.5,5,10].find(n=>n*unit>=raw)*unit)
  const first=Math.floor(min/step),last=Math.ceil((max||(!min?1:0))/step)
  const low=first*step,high=last*step
  const ticks=Array.from({length:last-first+1},(_,i)=>(first+i)*step)
  const scale=step>=1000000?1000000:step>=1000?1000:1
  const currency=scale===1000000?'млн ₽':scale===1000?'тыс. ₽':'₽'
  const y=v=>100*(v-low)/(high-low)
  const bar=({key,slot,base,value,marker})=>{
    if(marker)return `<i class="netMarker" style="background:${flowKeys.net[1]};bottom:${y(value)}%"></i>`
    if(value==null||value===0)return ''
    return `<i style="left:${19+66*slot/slots}%;width:${58/slots}%;bottom:${y(base+Math.min(0,value))}%;height:${Math.abs(value)*100/(high-low)}%;background:${flowKeys[key][1]}"></i>`
  }
  const info=f=>[monthLabel(f.month),...keys.map(k=>flowKeys[k][0]+' '+(f[k]==null?'—':rub(f[k])))].join(' · ')
  const controls=Object.entries(flowModes).map(([id,name])=>`<button data-flow-mode="${id}" aria-pressed="${id===ui.flowMode}">${name}</button>`).join('')
  const legend=keys.map(k=>`<span><i class="${k==='net'&&ui.flowMode==='stack'?'markerKey':'dot'}" style="background:${flowKeys[k][1]}"></i>${flowKeys[k][0]}</span>`).join('')
  return `<div class="flowModes" role="group" aria-label="Вид графика">${controls}</div><div class="legend">${legend}</div>
    <div class="flowFrame"><div class="flowScale"><small>${currency}</small>${ticks.map(v=>`<span style="bottom:${y(v)}%">${num(v/scale)}</span>`).join('')}</div>
    <div class="flowScroll"><div class="flowCanvas"  style="min-width:${slots*75}px">
    <div class="flowPlot">${ticks.map(v=>`<div class="flowTick${v===0?' baseline':''}" style="bottom:${y(v)}%"></div>`).join('')}${series.map(f=>
      `<div tabindex="0" class="period" aria-label="${info(f)}" data-info="${info(f)}">${f.bars.map(bar).join('')}</div>`).join('')}</div>
    <div class="axis">${series.map(f=>'<span>'+new Date(f.month+'-01T12:00').toLocaleString(ui.language,{month:'short'}).slice(0,3)+'</span>').join('')}</div></div></div>
    </div><p id="flowInfo">${info(series.at(-1))}</p>
    <small>Изменение общего капитала — разница снимков на первые числа соседних месяцев. ${ui.flowMode==='result'?'Переоценка = изменение капитала − операционный поток − поток от капитала. ':''}Прочерк означает, что нет пары снимков.</small>`
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-flow-mode]')
  if(!button)return
  ui.flowMode=button.dataset.flowMode
  const chart=$('flowChart')
  chart.innerHTML=flowChart()
  chart.querySelector('[aria-pressed=true]').focus({preventScroll:true})
})
for(const type of ['mouseover','focusin','click'])document.addEventListener(type,e=>{
  const trend=e.target.closest('[data-trend]')
  if(trend)trend.closest('section').querySelector('.trendInfo').textContent=trend.dataset.trend
  const period=e.target.closest('.period')
  if(period)$('flowInfo').textContent=period.dataset.info
})
document.addEventListener('click',e=>{
  const slice=e.target.closest('[data-ring]')
  if(!slice)return
  ui.ringPath=slice.dataset.ring
  $('allocationRing').innerHTML=portfolioRing()
  $('ringTitle').textContent=ui.ringPath?treeNode(dataset.data.portfolio,ui.ringPath).name:'Структура портфеля'
})
function capitalTrend(month,asOf){
  const end=asOf??(month<today.slice(0,7)?new Date(Date.parse(shift(month,1)+'-01')-86400000).toISOString().slice(0,10):today)
  const rows=snapshots().filter(r=>r.date<=end)
  if(!rows.length)return section('Динамика капитала','<p>Нет снимков на выбранную дату.</p>')
  const last=rows.at(-1),delta=balances(month,end).delta
  const start=Date.parse(rows[0].date),span=Date.parse(end)-start
  const x=date=>span?100*(Date.parse(date)-start)/span:50
  const dates=Array.from({length:span?5:1},(_,i)=>new Date(start+span*i/4).toLocaleDateString(ui.language==='en'?'en-GB':'ru',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'2-digit'}))
  function chart(key,label,color){
    const points=rows.map(r=>({x:x(r.date),date:r.date,value:r[key]}))
    const fit=exponentialFit(points)
    const curve=fit?Array.from({length:101},(_,x)=>({x,value:fit(x)})):[]
    const estimate={x:x(end),date:end,value:last[key]+delta,estimate:true}
    const all=[...points,estimate]
    const values=[...all,...curve].map(p=>p.value)
    const min=Math.min(...values),max=Math.max(...values)
    const pad=Math.max((max-min)*.1,Math.abs(max)*.001,.01)
    const raw=(max-min+2*pad)/5,unit=10**Math.floor(Math.log10(raw))
    const step=[1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*unit>=raw)*unit
    const low=Math.floor((min-pad)/step)*step
    const count=Math.ceil((max+pad-low)/step)
    const y=v=>100*(1-(v-low)/(step*count))
    const scale=step>=1000?1000:1
    const ticks=Array.from({length:count+1},(_,i)=>{
      const v=low+i*step
      return `<div class="trendTick" style="top:${y(v)}%"><span>${num(v/scale)}</span></div>`
    }).join('')
    const path=ps=>ps.map(p=>p.x+','+y(p.value)).join(' ')
    const info=p=>(p.estimate?'Оценка на ':'Снимок на ')+reportDate(p.date)+' · '+rub(p.value)+(fit?' · Тренд '+rub(fit(p.x)):'')
    const dots=all.map((p,i)=>{
      const left=i?(all[i-1].x+p.x)/2:0
      const right=i===all.length-1?100:(p.x+all[i+1].x)/2
      return `<div tabindex="0" data-trend="${info(p)}" aria-label="${info(p)}" style="left:${left}%;width:${right-left}%"></div><i class="${p.estimate?'estimated':''}" style="left:${p.x}%;top:${y(p.value)}%;color:${color}"></i>`
    }).join('')
    return section(label,`<div class="legend"><span><i class="dot" style="background:${color}"></i>Снимки, ${scale===1000?'тыс. ₽':'₽'}</span>
      <span class="estimateKey">Оценка</span>${fit?'<span class="fitKey">Экспоненциальный тренд</span>':'<span>Для тренда нужны минимум два снимка и все значения выше нуля</span>'}</div>
      <div class="trend">${ticks}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline stroke="${color}" points="${path(points)}"/>
        <polyline stroke="${color}" opacity=".45" points="${path(all.slice(-2))}"/>
        ${fit?'<polyline stroke="#bc6b26" stroke-dasharray="5 4" points="'+path(curve)+'"/>':''}
      </svg>${dots}</div>
      <div class="trendDates">${dates.map(d=>'<span>'+d+'</span>').join('')}</div>
      <p class="trendInfo">${info(estimate)}</p>`)
  }
  return '<div class="capitalCharts">'+chart('financial','Финансовый капитал','#19836c')+chart('total','Общий капитал','#395f99')+'</div>'
}
function periodSwitch(){
  return `<div class="flowModes periodBasis" role="group" aria-label="Границы периода">
    <button data-basis="calendar" aria-pressed="${!ui.rolling}">Календарный</button>
    <button data-basis="rolling" aria-pressed="${ui.rolling}">Скользящий</button></div>`
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-basis]')
  if(!button)return
  ui.rolling=button.dataset.basis==='rolling'
  if(ui.page===2)ui.dashboardRange=null
  render()
})

const overviewModes={month:'Месяц',quarter:'Квартал',year:'Год',custom:'Свой период'}
function overviewControls(range){
  const buttons=Object.entries(overviewModes).map(([key,title])=>
    `<button type="button" data-overview="${key}" aria-pressed="${ui.overviewPeriod===key}">${title}</button>`).join('')
  const detail=ui.overviewPeriod==='custom'?`<form id="overviewDates">
    <label>С <input type="date" name="start" value="${range.start}" max="${today}" required></label>
    <label>По <input type="date" name="end" value="${range.end}" max="${today}" required></label>
    <button>Применить</button></form>`:''
  return `<div class="overviewPeriods"><div class="flowModes">${buttons}</div>
    ${ui.overviewPeriod==='custom'?'':periodSwitch()}<small>${reportDate(range.start)} — ${reportDate(range.end)}${range.start>today?' · Период ещё не начался':''}</small>${detail}</div>`
}
document.addEventListener('click',e=>{
  const mode=e.target.closest('[data-overview]')?.dataset.overview
  if(!mode)return
  if(mode==='custom'&&!customRange){
    customRange=overviewRange(ui.m,ui.overviewPeriod)
    if(customRange.start>today)customRange=overviewRange(today.slice(0,7),'month')
  }
  ui.overviewPeriod=mode
  render()
})
document.addEventListener('submit',e=>{
  if(e.target.id!=='overviewDates')return
  e.preventDefault()
  const {start,end}=Object.fromEntries(new FormData(e.target))
  if(start>end)return toast('Дата начала должна быть не позже даты окончания.')
  customRange={start,end}
  ui.m=end.slice(0,7)
  render()
})
function overview(){
  const bar=overviewBar()
  if(ui.homeMode==='today'){
    const month=today.slice(0,7)
    const f=flow(month,today)
    const date=new Date(today+'T12:00').toLocaleDateString(ui.language==='en'?'en-GB':'ru',{day:'numeric',month:'long',year:'numeric'})
    return bar+'<div class="todayPeriod">С начала месяца по '+date+'</div>'+dailySummary(f,today,compactTrades())
  }
  const range=overviewRange(ui.m,ui.overviewPeriod,customRange)
  const asOf=range.end>today?today:range.end
  const f=periodFlow(dataset.data.operations,range,today)
  const s=range.start<=today?balances(ui.m,asOf):null
  const period=capitalPeriod(range)
  const ring=portfolioRing()
  const ringTitle=ring&&ui.ringPath?esc(treeNode(dataset.data.portfolio,ui.ringPath).name):'Структура портфеля'
  const charts=[
    `<section>${dashboardHeading(2,'Денежный поток · 12 месяцев')}<div id="flowChart">${flowChart()}</div></section>`,
    ring?`<section>${dashboardHeading(6,'<span id="ringTitle">'+ringTitle+'</span>')}<div id="allocationRing">${ring}</div><small class="homePortfolioDate">По текущим ценам портфеля</small></section>`:''
  ].filter(Boolean)
  return bar+'<div class="homeControls">'+overviewControls(range)+'</div>'+
    dashboardMetrics(f,s,period,asOf)+
    '<div class="homeDuo">'+budgetSummary()+goalsSummary()+'</div>'+
    (charts.length===2?'<div class="pair">'+charts.join('')+'</div>':charts.join(''))+
    capitalTrend(ui.m,asOf)
}

export { budgetPace, budgetSummary, capitalTrend, customRange, dashboardMetrics, flowBars, flowChart, flowModes, hideRingTip, overview, periodSwitch, portfolioRing, snapshot }
