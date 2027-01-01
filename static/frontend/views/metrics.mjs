import {translate} from '../locale.mjs'
import { $, esc, num, pct, rub, signed, signedValue } from '../components/format.mjs'
import { dataset, ui } from '../state.mjs'
import { monthLabel, reportDate, shift, today } from '../domain/periods.mjs'
import { sum } from '../domain/common.mjs'
import { exponentialFit, linearFit } from '../analytics/trends.mjs'
import { metricCatalog, metricSeries } from '../analytics/registry.mjs'
import { changeFormula, compileMetric } from '../analytics/formulas.mjs'
import { save } from '../actions.mjs'
import { render } from '../render.mjs'
import { toast } from '../components/feedback.mjs'

let metricOptions=[]

let metricRows=[],activeMetrics=[],viewport,plotObserver,drag,selection
let plotMode='select'
const metricFits=new Map()
function fitsFor(id){
  if(!metricFits.has(id))metricFits.set(id,new Set())
  return metricFits.get(id)
}
function seriesColor(i){
  return ['#136e60','#bd5b21','#4b65ba','#a84179','#876324','#287da7'][i]||('hsl('+Math.round(i*137.508%360)+' 57% 42%)')
}
const plotPaths={
  edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
  favorite:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  pan:'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
  select:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M11 3h2M3 11v2M21 11v2M11 21h2',
  reset:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
  mean:'M3 20h18M3 20V4M6 12h14',
  linear:'M3 20h18M3 20V4M6 16L20 5',exp:'M3 20h18M3 20V4M6 16Q18 16 20 4',
  calendar:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15h8',
  add:'M4 12h16M12 4v16',remove:'M6 6l12 12M18 6L6 18',
  zoom:'M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M6 10h8m-4-4v8'
}
function plotButton(icon,label,attrs){
  return `<button ${attrs} title="${esc(label)}" aria-label="${esc(label)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${plotPaths[icon]}"/></svg></button>`
}
function rememberPicker(button){
  const picker=$('metricPicker'),list=$('metricResults')
  const query=$('metricSearch').value,open=picker.open,top=list.scrollTop
  const expanded=new Map(Array.from(list.querySelectorAll('details'),g=>[g.dataset.group,g.open]))
  const row=button?.closest('.metricOption')
  const group=row?.closest('details').dataset.group,index=row?.querySelector('[data-metric]').dataset.metric
  const y=row?.getBoundingClientRect().top
  return ()=>{
    if(ui.page!==9||!$('metricPicker'))return
    const target=$('metricResults')
    $('metricPicker').open=open
    $('metricSearch').value=query
    target.innerHTML=metricGroups(query)
    let anchor
    for(const g of target.querySelectorAll('details')){
      if(expanded.has(g.dataset.group))g.open=expanded.get(g.dataset.group)
      if(g.dataset.group===group)anchor=g.querySelector(`[data-metric="${index}"]`)?.closest('.metricOption')
    }
    target.scrollTop=top
    if(anchor&&top>0)target.scrollTop+=anchor.getBoundingClientRect().top-y
  }
}
function metricGroups(query=''){
  const norm=s=>s.toLowerCase().replaceAll('ё','е')
  const words=norm(query).trim().split(/\s+/)
  const groups=new Map(),favorites=new Set(dataset.data.favorites)
  metricOptions.forEach((item,i)=>{
    if(!words.every(w=>norm(item.group+' '+item.label+' '+item.id+' '+translate(item.group)+' '+translate(item.label)).includes(w)))return
    if(favorites.has(item.id)){
      if(!groups.has('Избранное'))groups.set('Избранное',[])
      groups.get('Избранное').push([item,i])
    }
    if(!groups.has(item.group))groups.set(item.group,[])
    groups.get(item.group).push([item,i])
  })
  return [...groups].sort(([a],[b])=>Number(b==='Избранное')-Number(a==='Избранное')).map(([group,items])=>{
    const open=query||group==='Избранное'||group===activeMetrics[ui.primary].group
    const buttons=items.map(([item,i])=>{
      const chosen=ui.metricKeys.includes(item.id)
      const add=!chosen&&item.percent===activeMetrics[ui.primary].percent
      const title=chosen?'Сделать основным':add?'Заменить основной график':'Переключить шкалу и заменить все графики'
      return `<div class="metricOption" style="--series:${seriesColor(ui.metricKeys.indexOf(item.id))}">${plotButton('favorite',favorites.has(item.id)?'Убрать из избранного':'В избранное',`data-favorite="${i}" aria-pressed="${favorites.has(item.id)}"`)}<button data-metric="${i}"  title="${title} · ${esc(item.id)}" aria-pressed="${chosen}">${esc(item.label)}</button>${item.deps?plotButton('edit','Изменить показатель',`data-edit-formula="${i}"`):''}${chosen?fitButtons(item,ui.metricKeys.indexOf(item.id)):add?plotButton('add','Добавить график','data-append="'+i+'"'):''}</div>`
    }).join('')
    return `<details data-group="${esc(group)}" ${open?'open':''}><summary>${esc(group)}<small>${items.length}</small></summary>${buttons}</details>`
  }).join('')||'<p>Совпадений нет.</p>'
}
function plotBounds(rows,months=0){
  const values=rows.slice(-months).flatMap(r=>r.values).filter(Number.isFinite)
  if(!values.length)values.push(0)
  const lo=Math.min(...values),hi=Math.max(...values)
  const pad=(hi-lo||Math.abs(hi)*.2||1)*.16
  const width=Math.max(1,(months?Math.min(rows.length,months):rows.length)-1)
  const last=Math.max(0,rows.length-1)
  return {x0:Math.max(0,last-width)-width*.04,x1:last+width*.08,y0:lo-pad,y1:hi+pad}
}
function scalePlot(v,axis,factor,anchor){
  const a=axis+'0',b=axis+'1',span=v[b]-v[a]
  if(axis==='x'&&(span*factor<.2||span*factor>2400)||axis==='y'&&(span*factor<.00001||span*factor>1e18))return
  const fixed=v[a]+span*anchor
  v[a]=fixed-span*factor*anchor
  v[b]=v[a]+span*factor
}
function metricChart(selected,rows,v=plotBounds(rows),width=800,height=400){
  if(!rows.length)return '<p>Нет данных за этот период.</p>'
  const dx=v.x1-v.x0,dy=v.y1-v.y0
  const x=i=>100*(i-v.x0)/dx,y=n=>100*(v.y1-n)/dy
  const percent=selected[0].percent
  const raw=dy/Math.max(3,Math.floor(height/70)),unit=10**Math.floor(Math.log10(raw))
  const step=[1,2,2.5,5,10].find(n=>n*unit>=raw)*unit
  const stride=Math.max(1,Math.ceil(dx*94/width))
  const scale=percent?1:step>=1e6?1e6:step>=1000?1000:1
  let grid='',paths='',dots='',notice=''
  for(let i=Math.ceil(v.x0/stride)*stride;i<=v.x1;i+=stride){
    const month=shift(rows[0].month,i)
    grid+=`<div class="mx" style="left:${x(i)}%"><span>${monthLabel(month)}</span></div>`
  }
  for(let offset=0;offset<80;offset++){
    const i=Math.ceil(v.y0/step)+offset
    if(i>Math.floor(v.y1/step))break
    const n=i*step
    grid+=`<div class="my ${i===0?'baseline':''}" style="top:${y(n)}%"><span>${percent?pct(n):num(n/scale)}</span></div>`
  }
  selected.forEach((item,j)=>{
    const points=[],color=seriesColor(j)
    paths+='<g opacity="'+(j===ui.primary?1:.42)+'">'
    let segment=[]
    function flush(){
      if(segment.length>1)paths+=`<polyline stroke="${color}" points="${segment.join(' ')}"/>`
      segment=[]
    }
    rows.forEach((r,i)=>{
      const value=r.values[j]
      if(value==null){flush();return}
      points.push({x:i,value})
      segment.push(x(i)+','+y(value))
      if(dx<45||segment.length===1||i===rows.length-1)dots+=`<i style="left:${x(i)}%;top:${y(value)}%;color:${color};opacity:${j===ui.primary?1:.42}"></i>`
    })
    flush()
    for(const kind of fitsFor(item.id)){
      if(kind==='mean'){
        if(points.length){
          const level=y(sum(points,p=>p.value)/points.length)
          paths+=`<polyline class="fitLine" stroke="${color}" stroke-dasharray="14 4 2 4" points="0,${level} 100,${level}"/>`
        }
        continue
      }
      const fit=kind==='exp'?exponentialFit(points):linearFit(points)
      if(!fit){
        notice=points.length<2?'Для тренда нужны минимум две точки.':'Экспоненциальный тренд доступен только для положительных значений.'
        continue
      }
      const coords=[]
      for(let k=0;k<=160;k++){
        const i=v.x0+dx*k/160,n=fit(i)
        if(Number.isFinite(n))coords.push(x(i)+','+Math.max(-10000,Math.min(10000,y(n))))
      }
      paths+=`<polyline class="fitLine" stroke="${color}" stroke-dasharray="${kind==='exp'?'2 5':'10 5'}" points="${coords.join(' ')}"/>`
    }
    paths+='</g>'
  })
  return `<span class="axisUnit">${percent?'%':scale===1e6?'млн ₽':scale===1000?'тыс. ₽':'₽'}</span>${grid}<div class="plotClip"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${paths}</svg>${dots}</div>${notice?'<span class="fitNotice">'+notice+'</span>':''}`
}
function loadSeries(){
  const origin=metricRows[0]?.month
  activeMetrics=ui.metricKeys.map(id=>metricOptions.find(x=>x.id===id))
  metricRows=metricSeries(activeMetrics,0)
  if(ui.metricWindow<0&&origin&&metricRows.length){
    const offset=monthNumber(origin)-monthNumber(metricRows[0].month)
    const x0=viewport.x0+offset,x1=viewport.x1+offset
    viewport={...plotBounds(metricRows.filter((_,i)=>i>=x0&&i<=x1)),x0,x1}
  }else{
    ui.metricWindow=Math.max(0,ui.metricWindow)
    viewport=plotBounds(metricRows,ui.metricWindow)
  }
  drag=selection=null
}
function metricsView(){
  metricOptions=metricCatalog()
  ui.metricKeys=ui.metricKeys.filter(id=>metricOptions.some(item=>item.id===id))
  if(!ui.metricKeys.length)ui.metricKeys=['net']
  if(ui.primary>=ui.metricKeys.length)ui.primary=0
  loadSeries()
  const tool=(id,name)=>plotButton(id,name,`data-mode-plot="${id}" aria-pressed="${plotMode===id}"`)
  return `<div class="terminal">
    <div id="plotBar">
      <div>${[[0,'Всё'],[36,'3 г'],[12,'1 г'],[6,'6 м'],[3,'3 м']].map(([n,label])=>`<button data-window="${n}">${label}</button>`).join('')}
      ${plotButton('calendar','Произвольный период','id="customDates"')}</div>
      <div id="plotActions">${tool('select','Выделение · средняя кнопка для сдвига')}${tool('pan','Сдвиг')}<span>${plotButton('reset','Сбросить масштаб','data-reset')}</span></div>
      <div id="plotFits"></div>
    </div>
    <form id="plotPeriod" hidden><input type="month" required id="plotFrom" aria-label="С месяца"><input type="month" required id="plotTo" aria-label="По месяц"><button>Применить</button></form>
    <div id="metricSurface" tabindex="0" aria-label="График показателей. Стрелки сдвигают график, Home сбрасывает масштаб.">
      <div id="metricDrawing"></div><div id="plotBrush" hidden></div>
      <div id="crossX" hidden></div><div id="crossY" hidden></div><div id="plotTip" hidden></div>
      <div data-axis="x" title="Потяните для изменения масштаба времени"></div>
      <div data-axis="y" title="Потяните для изменения масштаба значений"></div>
    </div>
    <details class="floatBox" id="metricPicker" open><summary>Показатели <small>${metricOptions.length}</small></summary>
      <div class="pickerBody">${metricMenu()}<input type="search" id="metricSearch" placeholder="Поиск по всем группам" aria-label="Поиск показателя">
      <div id="metricResults">${metricGroups()}</div></div></details>
    <details class="floatBox" id="plotLegend" open><summary>Ряды</summary><div id="metricLines"></div></details>
    <dialog id="metricDialog"></dialog><div id="rangeSummary" class="floatBox" hidden></div>
  </div>`
}
function fitButtons(item,index){
  return [['linear','Линейный тренд'],['exp','Экспоненциальный тренд'],['mean','Среднее за всю историю']].map(([kind,label])=>plotButton(kind,label+' · '+item.label,`data-series="${index}" data-fit="${kind}" aria-pressed="${fitsFor(item.id).has(kind)}"`)).join('')
}
function updateLegendValues(x){
  const list=$('metricLines')
  const index=x==null?null:Math.floor(x)
  if(list.dataset.month===String(index))return
  list.dataset.month=String(index)
  list.querySelectorAll('[data-choose] span').forEach((el,i)=>{
    const row=index===null?metricRows.findLast(r=>r.values[i]!=null):metricRows[index]
    const value=row?.values[i]
    el.textContent=value==null?'—':(activeMetrics[i].percent?pct:rub)(value)
  })
}
function plotLegend(){
  const current=activeMetrics[ui.primary]
  $('plotFits').style.setProperty('--series',seriesColor(ui.primary))
  $('plotFits').innerHTML=`<span>${esc(current.label)}</span>`+
    fitButtons(current,ui.primary)
  $('plotLegend').querySelector('summary').textContent='Ряды · '+activeMetrics.length
  $('metricLines').innerHTML=activeMetrics.map((item,i)=>{

    return `<div style="--series:${seriesColor(i)}"><button data-choose="${i}" aria-pressed="${ui.primary===i}" title="${esc(item.group+' · '+item.label)}"><b>${esc(item.label)}</b>
      <span></span></button>
      ${fitButtons(item,i)}
      ${activeMetrics.length>1?plotButton('remove','Убрать график','data-remove="'+i+'"'):''}</div>`
  }).join('')
  delete $('metricLines').dataset.month
  updateLegendValues()
}
function paintPlot(){
  const p=$('metricSurface')
  if(!p)return
  $('metricDrawing').innerHTML=metricChart(activeMetrics,metricRows,viewport,p.clientWidth,p.clientHeight)
  p.dataset.mode=plotMode
  for(const b of document.querySelectorAll('[data-window]'))b.setAttribute('aria-pressed',String(+b.dataset.window===ui.metricWindow))
  clearBrush()
  hideCross()
}
export function unmountMetrics(){
  plotObserver?.disconnect()
  drag=null
}
function mountMetrics(){
  unmountMetrics()
  if(ui.page!==9)return
  plotLegend()
  paintPlot()
  for(const panel of [$('metricPicker'),$('plotLegend')]){
    let preview=false
    panel.onpointerenter=e=>{
      if(e.pointerType!=='mouse'||panel.open)return
      preview=panel.open=true
    }
    panel.querySelector('summary').onclick=e=>{
      if(preview)e.preventDefault()
      preview=false
    }
    panel.onpointerleave=()=>{
      if(!preview)return
      preview=false
      if(panel.contains(document.activeElement))document.activeElement.blur()
      panel.open=false
    }
  }
  plotObserver=new ResizeObserver(paintPlot)
  plotObserver.observe($('metricSurface'))
}
function hideCross(){
  updateLegendValues()
  for(const id of ['crossX','crossY','plotTip'])$(id).hidden=true
}
function clearBrush(){
  selection=null
  $('plotBrush').hidden=$('rangeSummary').hidden=true
}
function plotPoint(e){
  const r=$('metricSurface').getBoundingClientRect()
  return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
}
function chartValue(p){
  const {x0,x1,y0,y1}=viewport
  return {x:x0+(x1-x0)*p.x,y:y1-(y1-y0)*p.y}
}
// Integer X positions are month starts. Fractional positions use the actual month length.
function cursorDay(origin,x){
  const i=Math.floor(x)
  const start=Date.parse(shift(origin,i)+'-01T00:00:00Z')
  const end=Date.parse(shift(origin,i+1)+'-01T00:00:00Z')
  return Math.floor((start+(end-start)*(x-i))/86400000)
}
const plotDay=['ru','en-GB'].map(lang=>new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',timeZone:'UTC'}))
function cursorDate(origin,x){
  const date=new Date(cursorDay(origin,x)*86400000)
  if(ui.dateFormat!=='local')return reportDate(date.toISOString().slice(0,10))
  const year=String(date.getUTCFullYear())
  return plotDay[ui.language==='en'?1:0].format(date)+(year===today.slice(0,4)?'':' '+year)
}
function crosshair(p){
  if(!metricRows.length||p.x<0||p.y<0||p.x>1||p.y>1)return hideCross()
  const v=chartValue(p)
  updateLegendValues(v.x)
  const fmt=activeMetrics[0].percent?pct:rub
  const tip=$('plotTip')
  tip.hidden=$('crossX').hidden=$('crossY').hidden=false
  $('crossX').style.left=100*p.x+'%'
  $('crossY').style.top=100*p.y+'%'
  tip.textContent=cursorDate(metricRows[0].month,v.x)+' · '+fmt(v.y)
  placeTip(p)
}
function placeTip(p){
  const tip=$('plotTip'),area=$('metricSurface')
  const pos=(n,size,len)=>Math.max(0,n*size+14+len>size?n*size-len-14:n*size+14)+'px'
  tip.style.left=pos(p.x,area.clientWidth,tip.offsetWidth)
  tip.style.top=pos(p.y,area.clientHeight,tip.offsetHeight)
}
function brush(a,b,done){
  const box=$('plotBrush'),w=Math.abs(a.x-b.x),h=Math.abs(a.y-b.y)
  const area=$('metricSurface'),horizontal=w*area.clientWidth>=4,vertical=h*area.clientHeight>=4
  if(!horizontal&&!vertical)return clearBrush()
  box.hidden=false
  Object.assign(box.style,{left:Math.min(a.x,b.x)*100+'%',top:Math.min(a.y,b.y)*100+'%',width:w*100+'%',height:h*100+'%'})
  const first=chartValue(a),last=chartValue(b)
  const rect={...viewport}
  if(horizontal)Object.assign(rect,{x0:Math.min(first.x,last.x),x1:Math.max(first.x,last.x)})
  if(vertical)Object.assign(rect,{y0:Math.min(first.y,last.y),y1:Math.max(first.y,last.y)})
  const fmt=activeMetrics[0].percent?pct:rub
  const month=i=>cursorDate(metricRows[0].month,i)
  const dates=horizontal?month(first.x)+' → '+month(last.x):month(first.x)
  const values=vertical?fmt(first.y)+' → '+fmt(last.y):fmt(first.y)
  if(done)selection=rect
  const days=horizontal?cursorDay(metricRows[0].month,last.x)-cursorDay(metricRows[0].month,first.x):0
  const spread=vertical?last.y-first.y:0
  const delta=activeMetrics[ui.primary].percent?signedValue(spread*100,n=>num(n)+' п. п.',true):signed(spread)
  const panel=$('rangeSummary')
  panel.hidden=false
  panel.inert=!done
  panel.innerHTML=`<div class="rangeCoords"><b>Δ ${signedValue(days,n=>num(n)+' дн.',true)}</b><span>${dates}</span><b>Δ ${delta}</b><span>${values}</span></div>${plotButton('zoom','Приблизить','data-selection="zoom"')}${plotButton('remove','Снять выделение','data-selection="clear"')}`
}
function resetViewport(months=0){
  ui.metricWindow=months
  viewport=plotBounds(metricRows,months)
  paintPlot()
}
function movePlot(p){
  const a=drag.start,v=drag.view
  const dx=p.x-a.x,dy=p.y-a.y
  if(drag.mode==='select'){
    brush(a,{x:Math.min(1,Math.max(0,p.x)),y:Math.min(1,Math.max(0,p.y))},false)
    return
  }
  ui.metricWindow=-1
  viewport={...v}
  if(drag.mode==='x')scalePlot(viewport,'x',Math.exp(-dx*3),a.x)
  else if(drag.mode==='y')scalePlot(viewport,'y',Math.exp(dy*3),1-a.y)
  else{
    const tx=dx*(v.x1-v.x0),ty=dy*(v.y1-v.y0)
    viewport={x0:v.x0-tx,x1:v.x1-tx,y0:v.y0+ty,y1:v.y1+ty}
  }
  paintPlot()
}
document.addEventListener('pointerdown',e=>{
  const plot=e.target.closest('#metricSurface')
  if(!plot||![0,1].includes(e.button)||!metricRows.length||drag)return
  e.preventDefault()
  plot.classList.add('mouseFocus')
  plot.focus({preventScroll:true})
  const mode=e.button===1?'pan':e.target.dataset.axis||(e.shiftKey?'select':plotMode)
  plot.setPointerCapture(e.pointerId)
  clearBrush()
  drag={id:e.pointerId,start:plotPoint(e),view:{...viewport},mode}
  crosshair(drag.start)
})
document.addEventListener('pointermove',e=>{
  if(ui.page!==9||!e.target.closest('#metricSurface'))return
  const point=plotPoint(e)
  if(drag&&drag.id!==e.pointerId)return
  if(drag)movePlot(point)
  crosshair(point)
})
document.addEventListener('pointerout',e=>{
  const plot=e.target.closest('#metricSurface')
  if(plot&&!plot.contains(e.relatedTarget)&&!drag)hideCross()
})
document.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId||ui.page!==9)return
  const point=plotPoint(e)
  if(drag.mode==='select')brush(drag.start,{x:Math.min(1,Math.max(0,point.x)),y:Math.min(1,Math.max(0,point.y))},true)
  else if(Math.abs(point.x-drag.start.x)+Math.abs(point.y-drag.start.y)>=.005)movePlot(point)
  drag=null
  crosshair(point)
})
document.addEventListener('pointercancel',()=>{if(drag&&ui.page===9){drag=null;paintPlot()}})
document.addEventListener('wheel',e=>{
  if(!e.target.closest('#metricSurface')||!e.deltaY||e.ctrlKey)return
  e.preventDefault()
  const p=plotPoint(e),axis=e.target.dataset.axis||(e.shiftKey?'y':'x')
  scalePlot(viewport,axis,Math.exp(Math.max(-.35,Math.min(.35,e.deltaY*.002))),axis==='x'?p.x:1-p.y)
  ui.metricWindow=-1
  paintPlot()
  crosshair(p)
},{passive:false})
document.addEventListener('dblclick',e=>{if(e.target.closest('#metricSurface'))resetViewport()})
function monthNumber(m){
  const [year,month]=m.split('-').map(Number)
  return year*12+month-1
}
function customPeriod(rows,from,to){
  const base=monthNumber(rows[0].month)
  const start=monthNumber(from)-base,end=monthNumber(to)-base
  const pad=.45
  return {...plotBounds(rows.filter((_,i)=>i>=start&&i<=end)),x0:start-pad,x1:end+pad}
}
document.addEventListener('submit',e=>{
  if(e.target.id!=='plotPeriod')return
  e.preventDefault()
  const a=$('plotFrom'),b=$('plotTo')
  if(a.value>b.value){
    b.min=a.value
    const input=b.parentElement.querySelector('input[type=text]')||b
    if(input!==b)input.setCustomValidity(translate('Дата начала должна быть не позже даты окончания.'))
    input.reportValidity()
    return
  }
  ui.metricWindow=-1
  viewport=customPeriod(metricRows,a.value,b.value)
  e.target.hidden=true
  paintPlot()
})
document.addEventListener('click',e=>{
  if(ui.page!==9)return
  const b=e.target.closest('button')
  if(!b)return
  const d=b.dataset
  if(b.id!=='customDates'&&!b.closest('#plotPeriod'))$('plotPeriod').hidden=true
  if(d.window!=null||d.reset!=null)return resetViewport(Number(d.window||0))
  if(d.modePlot){
    plotMode=d.modePlot
    for(const t of document.querySelectorAll('[data-mode-plot]'))t.setAttribute('aria-pressed',String(t===b))
    $('metricSurface').dataset.mode=plotMode
    return clearBrush()
  }
  if(d.selection&&selection){
    if(d.selection==='zoom'){viewport=selection;ui.metricWindow=-1;paintPlot()}
    else clearBrush()
    return
  }
  if(b.id==='customDates'){
    const form=$('plotPeriod')
    if(!metricRows.length)return
    form.hidden=!form.hidden
    $('plotFrom').value=shift(metricRows[0].month,Math.ceil(viewport.x0))
    $('plotTo').value=shift(metricRows[0].month,Math.floor(viewport.x1))
    $('plotTo').min=''
    return
  }
  if(d.fit){
    const fits=fitsFor(ui.metricKeys[Number(d.series)])
    if(fits.has(d.fit))fits.delete(d.fit)
    else fits.add(d.fit)
    for(const toggle of document.querySelectorAll('[data-fit]')){
      if(toggle.dataset.series===d.series&&toggle.dataset.fit===d.fit)
        toggle.setAttribute('aria-pressed',String(fits.has(d.fit)))
    }
    return paintPlot()
  }else if(d.choose!=null)ui.primary=Number(d.choose)
  else if(d.remove!=null){
    const i=Number(d.remove)
    ui.metricKeys.splice(i,1)
    if(i<ui.primary||ui.primary>=ui.metricKeys.length)ui.primary--
    loadSeries()
  }else if(d.metric!=null||d.append!=null){
    const item=metricOptions[Number(d.metric??d.append)]
    if(ui.metricKeys.includes(item.id))ui.primary=ui.metricKeys.indexOf(item.id)
    else{
      if(d.append!=null)ui.metricKeys.push(item.id)
      else if(item.percent!==activeMetrics[ui.primary].percent){ui.metricKeys=[item.id];ui.primary=0}
      else ui.metricKeys[ui.primary]=item.id
      loadSeries()
    }
  }else return
  if(d.choose==null)rememberPicker(b)()
  plotLegend()
  paintPlot()
})
document.addEventListener('input',e=>{if(e.target.id==='plotFrom')$('plotTo').min=e.target.value})
document.addEventListener('input',e=>{if(e.target.id==='metricSearch')$('metricResults').innerHTML=metricGroups(e.target.value)})
document.addEventListener('keydown',e=>{
  if(ui.page!==9)return
  $('metricSurface').classList.remove('mouseFocus')
  if(e.target.id==='metricSearch'&&e.key==='Enter'){e.preventDefault();$('metricResults').querySelector('[data-metric]')?.click()}
  if(e.key==='Escape'){drag=null;hideCross();$('plotPeriod').hidden=true;clearBrush();$('metricPicker').open=false}
  if(e.target.id!=='metricSurface')return
  if(e.key==='Home')resetViewport()
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
  if(!dir)return
  e.preventDefault()
  const dx=dir[0]*(viewport.x1-viewport.x0)/8,dy=dir[1]*(viewport.y1-viewport.y0)/8
  viewport.x0+=dx;viewport.x1+=dx;viewport.y0+=dy;viewport.y1+=dy
  ui.metricWindow=-1
  paintPlot()
})
function metricMenu(){
  return `<div class="metricMenu"><button class="light" id="newFormula">Формула</button>
    <select id="chooseSet" aria-label="Наборы графиков"><option value="">Наборы</option>${(dataset.data.metricSets||[]).map((s,i)=>`<option value="${i}">${esc(s.name)}</option>`).join('')}</select>
    <button class="light" id="saveSet" title="Сохранить текущие ряды и тренды">Сохранить набор</button></div>`
}
function formulaEditor(previous=null){
  const restore=rememberPicker()
  const dialog=$('metricDialog')
  dialog.innerHTML=`<h2>${previous?'Изменить показатель':'Новый показатель'}</h2><div class="row"><label>Название<input id="formulaName" maxlength="80"></label><label>Единица<select id="formulaUnit"><option>₽</option><option>%</option></select></label></div>
    <label>Добавить показатель<select id="operand"><option value="">Выберите из списка</option>${metricOptions.map((item,i)=>item.deps?'':`<option value="${i}">${esc(item.group+' · '+item.label)}</option>`).join('')}</select></label>
    <label>Формула<textarea id="formulaText" rows="3" placeholder="[income] - [expense]"></textarea></label>
    <small>Доступны +, −, *, / и скобки. Для процентов используйте долю, например [net] / [income].</small>
    <p id="formulaError" role="alert"></p><footer>${previous?'<button class="danger" id="deleteFormula">Удалить</button>':''}<button class="light" id="closeFormula">Отмена</button><button id="addFormula">${previous?'Сохранить':'Добавить'}</button></footer>`
  if(previous){
    $('formulaName').value=previous.name
    $('formulaUnit').value=previous.unit
    $('formulaText').value=previous.expression
    $('deleteFormula').onclick=()=>submit(null)
  }
  dialog.showModal()
  $('operand').onchange=e=>{
    if(!e.target.value)return
    const input=$('formulaText'),id=metricOptions[+e.target.value].id
    input.setRangeText('['+id.replaceAll(']',']]')+']',input.selectionStart,input.selectionEnd,'end')
    e.target.value=''
    input.focus()
  }
  $('closeFormula').onclick=()=>dialog.close()
  $('addFormula').onclick=()=>submit({name:$('formulaName').value.trim(),unit:$('formulaUnit').value,
    expression:$('formulaText').value.trim().replaceAll('−','-')})
  async function submit(f){
    const buttons=dialog.querySelectorAll('footer button')
    try{
      const {next,detached}=changeFormula(dataset.data,previous,f)
      if(f){
        const compiled=compileMetric(f.expression,new Map())
        for(const id of compiled.deps)if(!metricOptions.some(x=>!x.deps&&x.id===id))throw Error('Неизвестный показатель — '+id)
      }
      const en=ui.language==='en'
      if(!f||detached.length){
        const question=!f?(en?`Delete “${previous.name}”?`:`Удалить показатель «${previous.name}»?`):
          (en?'Change the unit?':'Изменить единицу измерения?')
        const note=detached.length?(en?' The series will be removed from these presets. Empty presets will be deleted. ':' Показатель будет исключён из следующих наборов. Пустые наборы будут удалены. ')+detached.join(', '):''
        if(!confirm(question+note))return
      }
      buttons.forEach(b=>b.disabled=true)
      const keys=ui.metricKeys,primary=keys[ui.primary]
      const old=previous&&'formula:'+previous.name,id=f&&'formula:'+f.name
      await save(next,!f?'Показатель удалён':previous?'Показатель изменён':'Показатель добавлен')
      if(previous){
        if(old!==id){
          if(id&&metricFits.has(old))metricFits.set(id,metricFits.get(old))
          metricFits.delete(old)
        }
        const remap=k=>k===old?id:k
        ui.metricKeys=keys.map(remap).filter(Boolean)
        if(f&&previous.unit!==f.unit&&keys.includes(old)){
          ui.metricKeys=primary===old?[id]:ui.metricKeys.filter(k=>k!==id)
        }
        ui.primary=Math.max(0,ui.metricKeys.indexOf(remap(primary)))
      }else{
        ui.metricKeys=[id];ui.primary=0;ui.metricWindow=0
      }
      render()
      if(previous)restore()
    }catch(error){
      buttons.forEach(b=>b.disabled=false)
      $('formulaError').textContent=error.message
    }
  }
}
document.addEventListener('change',e=>{
  if(e.target.id!=='chooseSet'||!e.target.value)return
  const lines=dataset.data.metricSets[+e.target.value].lines
  e.target.value=''
  const items=lines.map(l=>metricOptions.find(x=>x.id===l.id))
  if(items.some(x=>!x||x.percent!==items[0].percent))return toast('Проверьте показатели и единицы набора в настройках')
  ui.metricKeys=lines.map(l=>l.id)
  ui.primary=Math.max(0,lines.findIndex(l=>l.main))
  for(const l of lines)metricFits.set(l.id,new Set(l.fits))
  ui.metricWindow=0
  render()
})
document.addEventListener('click',async e=>{
  if(ui.page!==9)return
  const b=e.target.closest('button')
  if(!b)return
  try{
    if(b.id==='newFormula')return formulaEditor()
    if(b.dataset.editFormula!=null){
      const metric=metricOptions[+b.dataset.editFormula]
      const formula=dataset.data.formulas?.find(f=>'formula:'+f.name===metric.id)
      if(formula)return formulaEditor(formula)
    }
    if(b.id==='saveSet'){
      const name=prompt(translate('Название набора графиков'))?.trim()
      if(!name)return
      const sets=dataset.data.metricSets||[]
      if(sets.some(s=>s.name===name)&&!confirm(ui.language==='en'?`Replace preset “${name}”?`:'Заменить набор «'+name+'»?'))return
      const lines=ui.metricKeys.map((id,i)=>({id,main:i===ui.primary,fits:[...fitsFor(id)]}))
      const restorePicker=rememberPicker()
      await save({...dataset.data,metricSets:[...sets.filter(s=>s.name!==name),{name,lines}]},'Набор сохранён')
      restorePicker()
    }
    if(b.dataset.favorite!=null){
      const id=metricOptions[+b.dataset.favorite].id,favorites=new Set(dataset.data.favorites)
      if(favorites.has(id))favorites.delete(id)
      else favorites.add(id)
      const restorePicker=rememberPicker(b)
      await save({...dataset.data,favorites:[...favorites]},'Избранное обновлено')
      restorePicker()
    }
  }catch(err){toast(err.message)}
})

export { brush, crosshair, cursorDate, cursorDay, customPeriod, fitsFor, metricChart, metricFits, metricsView, mountMetrics, plotLegend, scalePlot }
