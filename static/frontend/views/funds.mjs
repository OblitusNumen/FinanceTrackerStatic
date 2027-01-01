import {plot} from '../components/charts.mjs'
import { monthLabel, today } from '../domain/periods.mjs'
import { flow } from '../domain/cashflow.mjs'
import { balanceAmount, esc, num, operationDate, reportChange, rub } from '../components/format.mjs'
import { reportLine, reportMatrix } from '../components/reports.mjs'
import { fundColumns, fundsFor, goalRank, goalStatusRank, savingsFor, savingsRate } from '../domain/funds.mjs'
import { sum } from '../domain/common.mjs'
import { cards, section, table } from '../components/layout.mjs'
import { dataset, ui } from '../state.mjs'
import { toast } from '../components/feedback.mjs'
import { save } from '../actions.mjs'
import { reportTable } from '../components/sorting.mjs'
import { icon } from '../components/icons.mjs'
import { action, newRow, quickAmount } from '../components/rows.mjs'

function fundCharts({months,periods}){
  const labels=months.slice().reverse().map(monthLabel)
  const rows=periods.slice(1).reverse()
  return `<section class="vizPanel"><div class="flowTrends fundTrends">
    <div><h2>Баланс и резервы</h2>${plot(labels,[
      {name:'Баланс фондов',hatchAgainst:1,values:rows.map(x=>x.balance),color:'#187663'},
      {name:'Накоплено по целям',values:rows.map(x=>x.reserved),color:'#9662b5'}
    ])}</div>
    <div><h2>Взносы по целям</h2>${plot(labels,[
      {name:'Факт',hatchAgainst:1,values:rows.map(x=>x.actual),color:'#187663'},
      {name:'План',values:rows.map(x=>x.monthly),color:'#9662b5'}
    ])}</div>
  </div></section>`
}
function fundHistory({months,columns,periods}){
  const heads=['Итого',...months.map(monthLabel)]
  const line=(name,fn,tone,fmt=num)=>reportLine(name,columns.map(x=>fmt(fn(x))),tone)
  const amountCell=(value,gap,hint)=>{
    const low=Math.round(gap*100)<0
    return `<span class="${low?'fundShortfall':'fundValue'}" title="${esc(hint+(low?' · Не хватает '+rub(-gap):''))}">${num(value)}</span>`
  }
  const accumulated=(x,i)=>{
    const hint=i?`На начало ${rub(x.reserved-x.opening-x.monthly+x.released)} · Уже отложено ${rub(x.opening)} · Плановые взносы ${rub(x.monthly)} · Снято с резерва ${rub(x.released)}`:'На конец периода'
    return amountCell(x.reserved,x.balance-x.reserved,hint)
  }
  const group=title=>'<tbody class="fundGroup">'+reportLine(title,heads.map(()=>''),'fundHeading')
  return reportMatrix('Пополнение по месяцам',heads,group('Движение средств')+
    line('Доходы',x=>x.income,'mint key')+
    line('Расходы за вычетом возвратов',x=>x.expense,'sand key')+
    line('Операционный поток',x=>x.net,'muted key',reportChange)+
    '</tbody>'+group('Сбережения и фонды')+
    line('Нормативные сбережения',x=>savingsFor(x).target,'blue key')+
    line('Изменение фондов',x=>savingsFor(x).surplus,'grand',reportChange)+
    reportLine('Баланс фондов',periods.map(x=>num(x.balance)),'grand fundBalance')+
    '</tbody>'+group('Цели')+
    reportLine('Покупки по целям',periods.map(x=>num(x.bought)),'key')+
    reportLine('Взносы по целям · факт',periods.map(x=>amountCell(x.actual,x.gap,'Изменение фондов плюс покупки по целям')),'mint key')+
    reportLine('Взносы по целям · план',periods.map(x=>num(x.monthly)),'muted key')+
    reportLine('Накоплено по целям',periods.map(accumulated),'grand fundReserved')+'</tbody>','')
}
function fundCards(f,rate){
  const balance=savingsFor(f.total,rate).surplus
  const input=`<input id="fundRate" type="number" aria-label="Целевая норма сбережений, %" min="0" max="100" step="any" required value="${rate}">`
  return cards(['Остаток',balanceAmount(balance-f.reserved),'За вычетом резервов на цели'],
    ['Целевая норма сбережений, %',input,'За месяц · '+rub(savingsFor(flow(ui.m),rate).target)],
    ['Баланс фондов',balanceAmount(balance),monthLabel(f.first)+' — '+monthLabel(ui.m)],
    ['Накоплено по целям',rub(f.reserved),'План взносов за месяц · '+rub(f.monthly)])
}
function previewFundRate(input){
  const rate=input.validity.valid?input.valueAsNumber:savingsRate()
  const template=document.createElement('template')
  template.innerHTML=fundCards(fundsFor(ui.m),rate)
  const updated=template.content.querySelectorAll('article')
  input.closest('.cards').querySelectorAll('article').forEach((card,i)=>{
    if(card.contains(input))card.lastElementChild.textContent=updated[i].lastElementChild.textContent
    else card.innerHTML=updated[i].innerHTML
  })
}
document.addEventListener('input',e=>{
  if(e.target.id==='fundRate')previewFundRate(e.target)
})
document.addEventListener('keydown',e=>{
  const input=e.target
  if(input.id!=='fundRate')return
  if(e.key==='Escape'){input.value=savingsRate();previewFundRate(input)}
  if(e.key==='Escape'||e.key==='Enter')input.blur()
})
document.addEventListener('change',async e=>{
  const input=e.target
  if(input.id!=='fundRate')return
  if(!input.checkValidity()){
    input.value=savingsRate()
    previewFundRate(input)
    toast('Укажите норму сбережений от 0 до 100%')
    return
  }
  if(input.valueAsNumber===savingsRate())return
  const next=structuredClone(dataset.data)
  next.funds.rate=input.valueAsNumber
  input.disabled=true
  try{await save(next)}catch(err){
    input.disabled=false
    input.value=savingsRate()
    previewFundRate(input)
    toast(err.message)
  }
})
function goalStatus(x){
  const pause=today<x.wait&&!x.canBuy&&(x.left||x.blocked||x.state==='saving')
  return `<span data-goal-state="${x.state}">${x.status}</span>${pause?'<small>Пауза до '+operationDate(x.wait)+'</small>':''}`
}
function goalProgress(x){
  const part=n=>x.price?Math.max(0,Math.min(100,n*100/x.price)):0
  const increment=x.canBuy?0:x.contribution
  const label=x.canBuy?'Накоплено '+rub(x.saved)+' · можно купить':
    'До начала месяца '+rub(x.saved-increment)+' · взнос за месяц '+rub(increment)
  const stripe=increment>0?`<i style="width:${part(increment)}%"></i>`:''
  return `${rub(x.saved)} / ${rub(x.price)}<div class="goalMeter" title="${label}" aria-label="${label}"><i style="width:${part(x.saved-increment)}%"></i>${stripe}</div>`
}
function goalName(x){
  const symbol={ready:'cart',saving:'funds',waiting:'clock',short:'warn',done:'check'}[x.state]
  return `<span class="goalName"><span title="${esc(x.status)}">${icon(symbol)}</span>${esc(x.name)}</span>`
}
function goalTable(f){
  const headers=['Цель','Важность','Накоплено / стоимость','Взнос в месяц','Осталось','Конец накопления','Статус','']
  const total=['Итого по целям','',rub(sum(f.goals,x=>x.saved))+' / '+rub(sum(f.goals,x=>x.price)),
    rub(sum(f.goals,x=>x.left>0?x.monthly:0)),rub(sum(f.goals,x=>x.left)),'','','']
  return reportTable('goals',headers,f.goals,
    x=>[x.name,goalRank(x),x.saved,x.monthly,x.left,x.ready,goalStatusRank(x)],
    x=>[goalName(x),esc(x.priority),goalProgress(x),rub(x.monthly)+
      (Math.round((x.contribution-x.monthly)*100)?`<small class="goalMonthPlan">План · ${rub(x.contribution)}</small>`:''),rub(x.left),monthLabel(x.ready),
      goalStatus(x),
      x.goalLink||x.completedOn?'':`<div class="goalActions"><button class="${x.canBuy?'goalBuy':'light goalLink'}" data-finish="${x.index}">${x.canBuy?icon('check')+' Завершить':icon('link')+' Привязать расход'}</button>${action('goals',x.index)}</div>`],
    (heads,ordered,cells)=>table(heads,ordered.map(r=>cells(r.item)),'goals',f.goals.length?total:null))
}
function completedGoals(f){
  if(!f.archive.length)return ''
  const rows=reportTable('archive',['Цель','Дата покупки','План','Потрачено','Операция',''],f.archive,
      x=>[x.name,x.purchase.date,x.price,x.purchase.amount,x.purchase.category||"Вручную"],
      x=>[goalName({...x,state:'done',status:'Куплено'}),operationDate(x.purchase.date),rub(x.price),rub(x.purchase.amount),
        x.completedOn?'Вручную · без операции':`<button class="light" data-edit="operations"  data-id="${dataset.data.operations.indexOf(x.purchase)}">${esc(x.purchase.category)}</button><small>${esc([x.purchase.bank,x.purchase.note].filter(Boolean).join(' · '))}</small>`,
        `<div class="goalActions"><button data-finish="${x.index}">Изменить</button><button class="light" data-reopen="${x.index}">Вернуть в активные</button></div>`],
      (heads,ordered,cells)=>table(heads,ordered.map(r=>cells(r.item)),'archive',
        ['Итого по архиву','',rub(sum(f.archive,x=>x.price)),rub(sum(f.archive,x=>x.purchase.amount)),'','']))
  return `<details id="completedGoals" data-keep-open><summary>${icon('check')}Выполненные цели <span>${f.archive.length}</span>${icon('right')}</summary>${rows}</details>`
}
function funds(){
  const f=fundsFor(ui.m)
  const history=fundColumns(f,ui.m)
  return fundCards(f,savingsRate())+fundCharts(history)+
    section('Цели и покупки <span class="readyCount">'+icon('cart')+' Можно купить · '+f.goals.filter(x=>x.canBuy).length+'</span>','<div class="row">'+newRow('goals','Цель')+'<span>План на '+monthLabel(ui.m)+' · <b>'+rub(f.monthly)+'</b></span><span>Пауза с даты добавления · '+quickAmount('funds','pause','',dataset.data.funds.pause,dataset.data.funds.pause+' дн.','Пауза в днях')+'</span></div>'+
      '<p>Среди накопленных целей первыми идут более важные, затем раньше накопленные. При равенстве — с более ранним началом, затем более дорогие. Если денег не хватает, очередь останавливается.</p>'+goalTable(f)+'<small class="goalKey">Если план на выбранный месяц отличается от обычного взноса, он указан под суммой. Штриховка показывает плановый взнос. У доступных к покупке целей вся полоса сплошная.</small>'+completedGoals(f))+
    fundHistory(history)+
    '<p>Норма действует с первой операции. Баланс начинается с нуля. Факт по взносам — изменение фондов плюс покупки по целям. Красным выделены факт ниже плана и накопления сверх баланса фондов.</p>'
}

export { fundCards, fundHistory, funds, goalStatus }
