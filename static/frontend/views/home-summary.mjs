import {dataset,ui} from '../state.mjs'
import {budgetRing} from './flow-charts.mjs'
import {labels} from '../routes.mjs'
import {icon} from '../components/icons.mjs'
import {spark} from '../components/charts.mjs'
import {savingsDisplay} from '../components/reports.mjs'
import {esc,num,pct,ratioPercent,rub,signed} from '../components/format.mjs'
import {liquidityAt} from '../domain/capital.mjs'
import {amount as operationAmount,flow,indicators} from '../domain/cashflow.mjs'
import {contributionStats,fundsFor,savingsFor,savingsRate} from '../domain/funds.mjs'
import {budgetFor,monthlyBudget,monthPace,spendingTone} from '../domain/budget.mjs'
import {monthLabel,operationDate,reportDate,shift,today} from '../domain/periods.mjs'
import {sum} from '../domain/common.mjs'

const clamp=n=>Math.min(100,Math.max(0,n*100))
const money=n=>n==null?'—':rub(n)
const amount=(label,value,tone='')=>`<div class="summaryAmount"><small>${label}</small><b class="${tone}">${value}</b></div>`

export function dashboardHeading(index,title){
  const symbol={1:'receipt',2:'transfer',3:'wallet',4:'target',5:'bank',6:'pie',7:'transfer'}[index]
  return `<div class="dashboardHeading"><h2>${icon(symbol)}${title}</h2><button class="light dashboardLink" data-index="${index}">Открыть ${index===7?'ребалансировку':labels[index].toLowerCase()} ${icon('right')}</button></div>`
}
function meter(ratio,mark=null){
  const valid=Number.isFinite(ratio)
  return `<div class="overviewMeter" aria-hidden="true"><i style="width:${valid?clamp(ratio):0}%"></i>${mark==null?'':`<b style="left:${clamp(mark)}%"></b>`}</div>`
}
function highlights(f,asOf){
  const month=asOf.slice(0,7)
  const history=Array.from({length:12},(_,i)=>flow(shift(month,i-11),asOf))
  const headline=(id,value)=>{
    const label=indicators[id].label
    const mini=spark(history.map(indicators[id].read),label+' · 12 месяцев по '+monthLabel(month),id,savingsRate()/100)
    return `<div class="kpiValue"><small>${icon({net:'transfer',savings:'percent',coverage:'shield'}[id])}${label}</small><strong>${value}</strong>${mini}</div>`
  }
  const rate=indicators.savings.read(f),coverage=indicators.coverage.read(f)
  const savings=savingsDisplay(rate),target=rub(savingsFor(f).target)
  const note=savings.warning?`<span class="savingsWarning">${icon('warn')}${savings.warning} (${target})</span>`:`Цель · ${num(savingsRate())}% (${target})`
  return `<div class="homeHighlights">
    <section class="primaryFlow">${headline('net',signed(f.net))}
      <div class="summarySplit">${amount('Доходы',rub(f.income),'homeIncome')}${amount('Расходы',rub(f.expense),'homeExpense')}</div>
      <div class="combinedFlow"><small>${indicators.totalFlow.label}</small><b>${signed(indicators.totalFlow.read(f))}</b></div>
    </section>
    <section class="homeSavings">${headline('savings',savings.value)}
      ${meter(rate,savingsRate()/100)}<small>${note}</small>
    </section>
    <section class="homeCoverage">${headline('coverage',ratioPercent(coverage))}
      ${meter(coverage)}<small>${f.expense>0?rub(f.capitalFlow)+' из '+rub(f.expense):'Нет расходов для расчёта'}</small>
    </section>
  </div>`
}

// The first available snapshot can fall inside the selected period.
function changeBreakdown(f,period){
  const net=period?.net??f.net,capital=period?.capitalFlow??f.capitalFlow
  const steps=[0,net,net+capital,period?.change??net+capital]
  const low=Math.min(...steps),span=Math.max(...steps)-low||1
  const x=v=>100*(v-low)/span
  const rows=[['Операционный поток',net],['Поток от капитала',capital],['Переоценка',period?.revaluation]]
  const bars=rows.map(([label,value],i)=>{
    const a=x(steps[i]),b=x(steps[i+1])
    return `<div class="changeStep"><small>${label}</small><div aria-hidden="true">
      ${value?`<i class="${value<0?'minus':'plus'}" style="left:${Math.min(a,b)}%;width:${Math.abs(b-a)}%"></i>`:''}
      ${i<2&&rows[i+1][1]!=null?`<em style="left:${b}%"></em>`:''}</div>
      <b>${value==null?'—':signed(value)}</b></div>`
  }).join('')
  return `<section class="homeChange">
    <div class="summaryHeading"><h2>${icon('rise')}Изменение капитала</h2><strong>${period?signed(period.change):'—'}</strong></div>
    <small>${period?.note??'Для оценки нужны два снимка капитала'}</small>
    <div class="changeSteps" style="--origin:${x(0)}%">${bars}</div>
    <div class="changeDetail"><small>Поток от капитала</small><span>Доходы ${rub(period?.passive??f.passive)} · расходы ${rub(period?.cost??f.cost)}</span></div>
  </section>`
}
function capitalSummary(s,asOf){
  const snap=s?.snapshot
  return `<section class="homeBalances">${dashboardHeading(5,'Капитал')}
    <small>${snap?'Снимок на '+reportDate(snap.date):'Нет фактического снимка'}</small>
    <div class="financialValue"><small>Финансовый капитал${s?' · оценка на '+reportDate(asOf):''}</small>
    <strong>${money(s?.financial)}</strong></div>
    ${s?`<small>На снимке ${rub(snap.financial)} · операционный поток ${signed(s.delta)}</small>`:''}
    <div class="summarySplit">${amount('Свободные средства',money(snap?.liquid))}${amount('Всего долгов',money(snap?.debts))}</div>
  </section>`
}
export function dashboardMetrics(f,s,period=null,asOf=today){
  return highlights(f,asOf)+`<div class="homeDuo homeResults">${changeBreakdown(f,period)}${capitalSummary(s,asOf)}</div>`
}
export function budgetPace(month,b,asOf=today){
  const days=new Date(+month.slice(0,4),+month.slice(5),0).getDate()
  const elapsed=month===asOf.slice(0,7)?+asOf.slice(8):month<asOf.slice(0,7)?days:0
  return {days,elapsed,forecast:elapsed?b.spent*days/elapsed:null}
}
export function budgetSummary(){
  const b=budgetFor(ui.m),{days,elapsed,forecast}=budgetPace(ui.m,b)
  const next=shift(ui.m,1),plan=Object.values(dataset.data.plans[next]||{})
  const left=b.total-b.spent,used=b.total>0?b.spent/b.total:null
  const mark=forecast==null||b.total<=0?null:clamp(forecast/b.total)
  const planned=Object.keys(b.plan).length>0
  return `<section class="homeBudget">${dashboardHeading(3,'Бюджет · '+monthLabel(ui.m))}
    <div class="summarySplit">${amount('Потрачено'+(used==null?'':' · '+pct(used)),rub(b.spent))}${amount('План на месяц',planned?rub(b.total):'Не задан')}</div>
    <div class="budgetTrack" style="--pace:${mark??0}%"><i class="${spendingTone(b.spent,b.total,monthPace(ui.m))}" style="width:${used==null?0:clamp(used)}%"></i>${mark==null?'':'<b style="left:var(--pace)"></b>'}</div>
    ${planned?line(left<0?'Перерасход':'Остаток бюджета',rub(Math.abs(left)),left<0?'neg':''):''}
    ${line('Прогноз расходов',money(forecast),planned&&forecast>b.total?'neg':'')}
    ${line('План на следующий месяц',plan.length?rub(sum(plan)):'Не задан')}
    <small>${days===elapsed?'Месяц завершён':'Дней до конца месяца · '+(days-elapsed)}${b.extra?' · Вне плана '+rub(b.extra):''}</small>
  </section>`
}
const line=(label,value,tone='')=>`<div class="homeLine"><small>${label}</small><b class="${tone}">${value}</b></div>`
export function goalsSummary(f=fundsFor(ui.m)){
  const ready=f.goals.filter(x=>x.canBuy)
  const title='Цели и фонды · '+monthLabel(ui.m)
  const purchases=ready.slice(0,3).map(g=>line(esc(g.name),rub(g.price),'pos')).join('')
  const empty=f.goals.length?'Нет доступных покупок':'Нет активных целей'
  const covered=f.reserved>0?Math.max(0,Math.min(1,f.balance/f.reserved)):null
  return `<section class="homeGoals">${dashboardHeading(4,title)}
    <div class="summarySplit">${amount('Баланс фондов',rub(f.balance))}${amount('На цели',rub(f.reserved))}</div>
    <div class="reserveCoverage">${meter(covered)}<small>${covered==null?'Нет резервов':'Обеспечено '+pct(covered)}</small></div>
    ${line('Остаток',rub(f.available),f.available<0?'neg':'pos')}
    ${line('План взносов за месяц',rub(f.monthly))}
    ${line('Можно купить',ready.length+' из '+f.goals.length)}
    ${purchases||'<small>'+empty+'</small>'}
    ${ready.length>3?'<small>Ещё '+(ready.length-3)+' в разделе целей</small>':''}
  </section>`
}

function todayBudget(b,date){
  const planned=Object.keys(b.plan).length>0
  const {days,elapsed,forecast}=budgetPace(b.month,b,date)
  const remaining=days-elapsed+1
  const unit=ui.language==='en'?'days':{one:'день',few:'дня',many:'дней'}[new Intl.PluralRules('ru').select(remaining)]
  const time=remaining===1?'Сегодня последний день месяца':`До конца месяца · ${remaining} ${unit}, включая сегодня`
  const left=b.total-b.spent
  const extra=Math.round(b.extra*100)!==0
  const showForecast=forecast!=null&&Math.round(forecast*100)!==Math.round(b.spent*100)
  return `<section class="todayBudget">${dashboardHeading(3,'Бюджет')}
    <div class="budgetFocus">
      ${budgetRing(b,true,elapsed/days)}
      <div>
        ${planned?`<small>Использовано</small><strong class="${left<0?'neg':''}">${b.total?pct(b.spent/b.total):'—'}</strong>`:'<small>План на месяц не задан</small>'}
        ${planned&&left>0&&remaining>1?`<small>${rub(left/remaining)} в день, включая сегодня</small>`:''}
        ${line('План на месяц',planned?rub(b.total):'—')}
        ${planned?line('Потрачено',rub(b.spent)):''}
        ${showForecast?line('Прогноз расходов',money(forecast),planned&&forecast>b.total?'neg':''):''}
      </div>
    </div>
    ${extra?`<div class="budgetFoot">${line('Вне плана',rub(b.extra))}${planned?line('Остаток с учётом внеплановых',rub(left-b.extra),left<b.extra?'neg':''):''}</div>`:''}
    <small>${time}</small>
  </section>`
}
function contributionCard(funds,f){
  const {actual,monthly,gap}=contributionStats({...funds,change:savingsFor(f).surplus})
  const below=Math.round(gap*100)<0
  const min=Math.min(0,actual),max=Math.max(0,monthly,actual)
  const x=v=>100*(v-min)/(max-min||1)
  const status=!monthly?'Нет плановых взносов':below?'До плана не хватает':Math.round(gap*100)>0?'План перевыполнен на':'План выполнен'
  return `<section class="todayContributions">
    <div class="contributionHeading"><h2>${icon('target')}Взносы по целям</h2>${monthly>0?`<small>${pct(actual/monthly)}</small>`:''}</div>
    <div class="contributionResult ${!monthly?'':below?'neg':'pos'}"><span>${status}</span>${monthly&&Math.round(gap*100)?`<strong>${rub(Math.abs(gap))}</strong>`:''}</div>
    <div class="contributionScale ${below?'neg':'pos'}" style="--zero:${x(0)}%;--start:${x(min)}%;--width:${Math.abs(x(actual)-x(0))}%;--plan:${x(monthly)}%">
      <i></i><b title="0 ₽">${actual<0?'<span>0</span>':''}</b>${monthly>0?'<em title="План · '+rub(monthly)+'"></em>':''}
    </div>
    <div class="contributionNote"><small>Факт · ${rub(actual)}</small><small>План на месяц · ${rub(monthly)}</small></div>
  </section>`
}
function readyGoals(funds){
  const ready=funds.goals.filter(x=>x.canBuy)
  const rows=ready.map(x=>`<li>${icon('cart')}<span translate="no">${esc(x.name)}</span><b>${rub(x.price)}</b></li>`).join('')
  return `<section class="todayGoals">${dashboardHeading(4,'Можно купить')}
    ${rows?`<ul class="purchaseList">${rows}</ul>`:`<small>${funds.goals.length?'Пока нет доступных покупок':'Нет активных целей'}</small>`}
    <div class="summarySplit">${amount('Баланс фондов',rub(funds.balance),funds.available<0?'neg':'pos')}${amount('Накоплено по целям',rub(funds.reserved))}</div>
  </section>`
}
function liquidityBreakdown(balance,date){
  if(!balance)return ''
  return `<button class="liquidityInfo" type="button" popovertarget="liquidityDetail" aria-label="Расчёт чистой ликвидности">${icon('info')}</button>
    <div id="liquidityDetail" popover>
      <div><b>Расчёт чистой ликвидности</b><button type="button" popovertarget="liquidityDetail" popovertargetaction="hide" aria-label="Закрыть">${icon('close')}</button></div>
      <div><span>По снимку на ${reportDate(balance.date)}</span><b>${rub(balance.snapshot.liquid)}</b></div>
      <small>${reportDate(balance.date)} — ${reportDate(date)}</small>
      <div><span>Операционный поток</span><b>${signed(balance.delta)}</b></div>
      <div><span>Переводы по вкладам и инвестициям</span><b>${signed(balance.transfers)}</b></div>
      <div><b>Чистая ликвидность</b><b>${rub(balance.value)}</b></div>
    </div>`
}
export function dailySummary(f,date=today,trades=''){
  const month=date.slice(0,7),funds=fundsFor(month,date),liquidity=liquidityAt(date)
  const note=liquidity?(liquidity.extrapolated?'Экстраполяция по снимку на ':'По снимку на ')+reportDate(liquidity.date):'Нет снимка на эту дату'
  return `<div class="todayTop">
    ${todayBudget(monthlyBudget(month,f),date)}
    <div class="todayStack">
      <section class="todayLiquidity"><h2>${icon('bank')}Чистая ликвидность</h2>
        ${liquidityBreakdown(liquidity,date)}
        <strong class="${liquidity?.value<0?'neg':''}">${money(liquidity?.value)}</strong><small>${note}</small>
      </section>
      ${contributionCard(funds,f)}
    </div>
  </div>
  <div class="todayBody">
    <div class="todayStack">${readyGoals(funds)}
      <section class="todayTrades">${dashboardHeading(7,'Ребалансировка')}${trades}</section>
    </div>
    <section class="todayActivity">${dashboardHeading(1,'Последние операции')}<div id="activityRows"></div></section>
  </div>`
}
let activityObserver
export function unmountOverview(){activityObserver?.disconnect()}
export function mountOverview(){
  const list=document.getElementById('activityRows')
  if(!list)return
  const recent=dataset.data.operations.filter(o=>o.date<=today).reverse().sort((a,b)=>b.date.localeCompare(a.date))
  let previous=0
  const fit=()=>{
    const size=parseFloat(getComputedStyle(list).getPropertyValue('--rowHeight'))
    const count=Math.max(1,Math.floor(list.clientHeight/size))
    if(previous===count)return
    previous=count
    list.innerHTML=recent.slice(0,count).map(o=>{
      const detail=[o.bank,o.note].filter(Boolean).join(' · ')
      return `<div class="activityRow"><time datetime="${o.date}">${operationDate(o.date)}</time>
        <b>${signed(operationAmount(o))}</b>
        <span translate="no" title="${esc([o.category,detail].filter(Boolean).join(' · '))}">${esc(o.category)}<small>${esc(detail)}</small></span></div>`
    }).join('')||'<small>Нет операций за период</small>'
  }
  fit()
  activityObserver=new ResizeObserver(fit)
  activityObserver.observe(list)
}
