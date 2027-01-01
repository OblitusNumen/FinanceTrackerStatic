import { bindSorting } from './components/sorting.mjs'
import { drawTree, redrawManualQuotes } from './views/portfolio.mjs'
import { storage } from './storage/api.mjs'
import { treeDirty } from './views/portfolio.mjs'
import { toast } from './components/feedback.mjs'
import { dataset, ui, decimalSeparator } from './state.mjs'
import { gridDiscard } from './views/settings.mjs'
import { filteredOps, observeOperations, operationBatch } from './views/operations.mjs'
import { overviewRange, today } from './domain/periods.mjs'
import { customRange } from './views/overview.mjs'
import { openHomeMode, openSection, openLanguage } from './router.mjs'
import { render } from './render.mjs'
import { $ } from './components/format.mjs'
import { editCapital, editRevaluation } from './views/capital.mjs'
import { refresh } from './views/quotes.mjs'
import { capitalGroups } from './domain/capital.mjs'
import { reportFolds } from './components/reports.mjs'
import { save } from './actions.mjs'

bindSorting(drawTree,redrawManualQuotes)
document.addEventListener('click',async e=>{
  const btn=e.target.closest('button,nav a[data-index]')
  if(!btn)return
  if(btn.tagName==='A'){
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return
    e.preventDefault()
  }
  try{
    if(treeDirty()&&(btn.dataset.index!==undefined||btn.id==='moex')){
      toast(ui.saveError||'Дождитесь сохранения портфеля');return
    }
    if(btn.dataset.journal)return openSection(1,btn.dataset.journal==='transfers')
    if(btn.dataset.homeMode)return openHomeMode(btn.dataset.homeMode)
    if(btn.dataset.index!==undefined){
      if(ui.page===8&&!gridDiscard())return
      ui.gridDirty=false
      ui.dashboardRange=null
      if(+btn.dataset.index===1){ui.opFilters={};ui.allOps=true;ui.opQuery='';ui.operationLimit=operationBatch}
      if(ui.page===0&&btn.classList.contains('dashboardLink')){
        const to=+btn.dataset.index
        const daily=ui.homeMode==='today'
        if(daily)ui.m=today.slice(0,7)
        if(to===2&&ui.overviewPeriod!=='custom')ui.flowPeriod=ui.overviewPeriod
        if(!daily&&(to===1||to===2&&ui.overviewPeriod==='custom'))ui.dashboardRange=overviewRange(ui.m,ui.overviewPeriod,customRange)
        if(to===1&&!daily){ui.opQuery='';ui.allOps=false}
        if(to===6&&ui.ringPath){ui.sunMode='actual';ui.sunPath=ui.ringPath}
      }
      ui.ringPath='';openSection(+btn.dataset.index)
    }
    if(btn.dataset.period&&ui.page===2){ui.dashboardRange=null;ui.flowPeriod=btn.dataset.period;render()}
    if(btn.id==='cancelSnapshot')$('snapshotForm').hidden=true
    if(btn.classList.contains('checkHistory'))return $('checkDialog').showModal()
    if(btn.id==='closeChecks')return $('checkDialog').close()
    if(btn.dataset.openCheck){
      $('checkDialog').close()
      const cell=document.querySelector('[data-check-date="'+btn.dataset.openCheck+'"]')
      cell?.scrollIntoView({block:'nearest',inline:'center'})
      if(cell)return editRevaluation(cell)
    }
    if(btn.dataset.checkDate)return editRevaluation(btn)
    if(btn.id==='manageGroups')editCapital()
    if(btn.id==='jumpPositions')$('treeStatus').closest('section').scrollIntoView({block:'start'})
    if(btn.id==='moex')await refresh()
    if(btn.id==='download'){
      storage.download(dataset.data,today)
    }
  }catch(err){toast(err.message)}
})
document.addEventListener('change',async e=>{
  const field=e.target
  if(field.id==='decimalSeparator'||field.id==='language'){
    const lang=field.id==='language'
    const old=lang?ui.language:decimalSeparator()
    if(treeDirty()||ui.gridDirty){
      field.value=old
      toast('Сначала сохраните или отмените изменения')
      return
    }
    field.disabled=true
    try{
      if(lang)openLanguage(field.value)
      else await save({...dataset.data,decimalSeparator:field.value})
    }catch(error){field.value=old;toast(error.message)}
    finally{field.disabled=false}
    return
  }
  if(e.target.id==='month'&&e.target.value){
    ui.dashboardRange=null
    if(ui.page===1){ui.allOps=false;ui.operationLimit=operationBatch}
    ui.m=e.target.value
    if(ui.overviewPeriod==='custom')ui.overviewPeriod='month'
    render()
  }
  if(e.target.id==='current'){ui.includeCurrent=e.target.checked;render()}
})
document.addEventListener('input',e=>{
  const key=e.target.dataset.operationFilter
  if(key)ui.opFilters[key]=e.target.value
  if(key||['query','all'].includes(e.target.id)){
    ui.opQuery=$('query').value
    ui.allOps=$('all').checked
    ui.operationLimit=operationBatch
    $('rows').innerHTML=filteredOps()
    observeOperations()
  }
})
document.addEventListener('submit',async e=>{
  e.preventDefault()
  if(e.target.id==='snapshotForm'){
    const form=e.target,old=form.dataset.original,date=form.elements.date.value
    if(old===date){form.hidden=true;return}
    if(Object.hasOwn(dataset.data.capital,date)){toast('На эту дату уже есть снимок');return}
    const next=structuredClone(dataset.data)
    next.capital[date]=old?next.capital[old]:{}
    if(old)delete next.capital[old]
    if(old&&next.revaluationChecks?.[old]){
      next.revaluationChecks[date]=next.revaluationChecks[old]
      delete next.revaluationChecks[old]
    }
    try{
      if(!old)capitalGroups().forEach((_,i)=>reportFolds.set('assets'+i,true))
      await save(next)
      const cell=document.querySelector('.matrixScroll [data-snapshot="'+date+'"]')?.closest('th')
      if(cell&&cell.cellIndex>1){
        const area=cell.closest('.matrixScroll')
        area.scrollLeft=cell.offsetLeft-cell.parentElement.cells[0].offsetWidth-cell.parentElement.cells[1].offsetWidth
      }
    }catch(error){toast(error.message)}
    return
  }
  if(e.target.id!=='calc')return
  const form=e.target
  const deposit=form.elements.cash.valueAsNumber,allowSales=form.elements.mode.value==='sell'
  if(deposit===dataset.data.portfolio.deposit&&allowSales===(dataset.data.portfolio.allowSales===true)){
    render()
    return
  }
  const next={...dataset.data,portfolio:{...dataset.data.portfolio,deposit,allowSales}}
  for(const item of form.elements)item.disabled=true
  $('calcState').textContent='Сохранение…'
  try{
    await save(next,'Параметры ребалансировки сохранены')
  }catch(error){
    for(const item of form.elements)item.disabled=false
    $('calcState').textContent='Не удалось сохранить'
    toast(error.message)
  }
})

import {types} from './domain/cashflow.mjs'
import {repaintPanel} from './components/charts.mjs'
document.addEventListener('change',e=>{
  if(e.target.id==='chartSnapshot'){ui.chartSnapshot=e.target.value;repaintPanel('capital')}
})
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-chart],[data-snap-choice],[data-filter-kind],[data-day],[data-clear-filters]')
  if(!target)return
  const d=target.dataset
  if(d.chart){
    if(d.tab===undefined)ui.foldedCharts[d.chart]=!ui.foldedCharts[d.chart]
    else{ui.charts[d.chart]=Number(d.tab);ui.foldedCharts[d.chart]=false}
    repaintPanel(d.chart)
  }
  if(d.snapChoice){ui.chartSnapshot=d.snapChoice;repaintPanel('capital')}
  if(d.day||d.filterKind||'clearFilters' in d){
    ui.opFilters=d.day?{start:d.day,end:d.day}:d.filterKind?{
      start:d.from,end:d.to,category:d.category,type:d.filterKind==='1'?'expenses':types[Number(d.filterKind)]
    }:{}
    ui.dashboardRange=null
    ui.allOps=true
    ui.operationLimit=operationBatch
    ui.opQuery=''
    openSection(1)
  }
})
function hideVizTip(){document.getElementById('vizTip')?.remove()}
for(const event of ['pointermove','focusin'])document.addEventListener(event,e=>{
  const node=e.target.closest('[data-vhint]')
  if(!node){hideVizTip();return}
  let tip=$('vizTip')
  if(!tip){tip=document.createElement('div');tip.id='vizTip';document.body.append(tip)}
  tip.textContent=node.dataset.vhint
  const rect=node.getBoundingClientRect()
  tip.style.left=Math.max(6,Math.min((e.clientX??rect.left)+14,innerWidth-tip.offsetWidth-12))+'px'
  tip.style.top=Math.max(6,Math.min((e.clientY??rect.top)+14,innerHeight-tip.offsetHeight-12))+'px'
})
for(const event of ['scroll','click','pointercancel','focusout'])document.addEventListener(event,hideVizTip,true)
window.addEventListener('blur',hideVizTip)
