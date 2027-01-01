import {budgetCharts} from './flow-charts.mjs'
import { dataset, ui } from '../state.mjs'
import { budgetFor, budgetMonths, monthPace, previous, spendingTone } from '../domain/budget.mjs'
import { alignReport, reportLine, reportMatrix } from '../components/reports.mjs'
import { balanceAmount, esc, num, pct, rub, signed } from '../components/format.mjs'
import { monthLabel, shift } from '../domain/periods.mjs'
import { action, newRow, quickAmount } from '../components/rows.mjs'
import { sum } from '../domain/common.mjs'
import { cards, section, tableRows } from '../components/layout.mjs'
import { reportTable, sortHeading } from '../components/sorting.mjs'
import { budgetPace } from './overview.mjs'
import { savingsFor, savingsRate } from '../domain/funds.mjs'
import { flowRatios } from '../domain/cashflow.mjs'

const budgetModes={fact:'Потрачено, ₽',plan:'План, ₽',balance:'Остаток, ₽',ratio:'Использовано, %',remaining:'Остаток, %',categories:'По категориям'}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-budget-jump]')){
    document.querySelector('.budgetTable')?.closest('section')?.scrollIntoView({block:'start'})
    return
  }
  const button=e.target.closest('[data-budget-mode]')
  if(!button||button.dataset.budgetMode===ui.budgetMode)return
  const area=button.closest('.matrixScroll')
  const rows=area.querySelector('[data-budget-rows]')
  const left=area.scrollLeft
  ui.budgetMode=button.dataset.budgetMode
  for(const item of area.querySelectorAll('[data-budget-mode]'))
    item.setAttribute('aria-pressed',String(item===button))
  rows.innerHTML=budgetRows(budgetMonths())
  for(const row of rows.rows)row.cells[1]?.classList.add('pinnedValue')
  area.scrollLeft=left
  alignReport()
})
function budgetLegend(pace){
  if(pace===null)return `<div class="budgetLegend"><b>Завершённые месяцы</b><span class="budgetValue slow">Менее 80%</span><span class="budgetValue steady">От 80% до 100%</span><span class="budgetValue fast">Ровно 100%</span><span class="budgetValue over">Сверх плана</span></div>`
  return `<div class="budgetLegend"><b>Прошло ${pct(pace)} месяца</b><span class="budgetValue slow">Ниже темпа</span><span class="budgetValue steady">В темпе или до +20 п. п.</span><span class="budgetValue fast">От +20 п. п.</span><span class="budgetValue over">Сверх плана</span></div>`
}
function budgetColor(fact,plan,text,pace=monthPace(ui.m)){
  const tone=spendingTone(fact,plan,pace)
  if(!tone)return text
  const hint=pace===null?({slow:'Использовано меньше 80%',steady:'Использовано от 80% до 100%',fast:'Лимит исчерпан',over:'Перерасход'})[tone]:tone==='over'?'Перерасход':tone==='slow'?'Расходы ниже темпа месяца':tone==='fast'?'Опережение от 20 п. п.':'В темпе месяца или опережение менее 20 п. п.'
  return `<span class="budgetValue ${tone}" title="${hint}${pace===null?'':' · прошло '+pct(pace)+' месяца'}">${text}</span>`
}
function budgetBalance(plan,fact,format=num,pace=monthPace(ui.m)){
  if(plan==null)return '—'
  const value=Math.round((plan-fact)*100)/100
  return budgetColor(fact,plan,format(value),pace)
}
function budgetShare(fact,plan,pace,remaining=false){
  if(plan==null)return '—'
  if(plan===0&&fact>0)return budgetColor(fact,plan,'Сверх плана',pace)
  const share=plan>0?(remaining?1-fact/plan:fact/plan):0
  return budgetColor(fact,plan,pct(share),pace)
}
const planAmount=(v,format=num)=>v==null?'—':'<span class="budgetPlan">'+format(v)+'</span>'
function planEditor(history=budgetMonths(true)){
  const periods=new Set([...history.map(b=>b.month),...Object.keys(dataset.data.plans),shift(ui.m,1)])
  periods.delete(ui.m)
  const months=[ui.m,...[...periods].sort().reverse()]
  const keys=new Set([...Object.values(dataset.data.mapping),...months.flatMap(key=>Object.keys(dataset.data.plans[key]||{})),
    ...history.flatMap(b=>Object.keys(b.actual))])
  const controls='<div class="row">'+newRow('plans','Статья бюджета')+'</div>'+
    '<small>Выберите месяц вверху страницы — он закрепится слева. Нажмите сумму или прочерк для правки. Изменения сохраняются автоматически. Очистите поле, чтобы убрать лимит.</small>'
  const total=reportLine('Итого по плану',months.map(key=>{
    const values=Object.values(dataset.data.plans[key]||{})
    return values.length?num(sum(values)):'—'
  }),'grand')
  const rows=[...keys].filter(k=>!k.startsWith('Вне плана')).sort((a,b)=>a.localeCompare(b,'ru')).map(k=>
    reportLine(esc(k)+(Object.hasOwn(dataset.data.plans[ui.m]||{},k)?action('plans',k):''),months.map(key=>{
      const v=dataset.data.plans[key]?.[k]
      return quickAmount('plans',k,key,v??'',v==null?'—':num(v),monthLabel(key)+' · '+k)
    }),'component planInput')).join('')
  return reportMatrix('Редактирование плана',months.map(monthLabel),'<tbody>'+total+rows+'</tbody>',controls,'Статья бюджета, ₽')
}
function budgetHistory(history){
  const buttons=Object.entries(budgetModes).map(([id,label])=>
    `<button data-budget-mode="${id}" aria-pressed="${id===ui.budgetMode}">${label}</button>`).join('')
  const controls=`<label><input style="display:inline" type="checkbox" id="current" ${ui.includeCurrent?'checked':''}> Учитывать текущий месяц</label>`
  if(!history.length)return section('История бюджета',controls+'<p>Нет данных за этот период</p>')
  const row=(title,fn,tone='component')=>reportLine(title,history.map(fn),tone)
  const planned=(b,fn)=>Object.keys(b.plan).length?fn(b):'—'
  const summary='<tbody class="budgetSummaryRows">'+
    row('План',b=>planned(b,x=>planAmount(x.total)),'budgetLimit')+
    row('Расходы по бюджету',b=>num(b.spent),'budgetSpent')+
    row('Остаток',b=>planned(b,x=>budgetBalance(x.total,x.spent,num,monthPace(x.month))),'grand budgetLeft')+
    row('Использовано, %',b=>planned(b,x=>budgetShare(x.spent,x.total,monthPace(x.month))),'key budgetUsed')+
    row('Расходы вне плана',b=>num(b.extra),'budgetExtra')+
    row('Всего расходов',b=>num(b.expense),'budgetSpent')+
    row('Остаток с учётом внеплановых расходов',b=>planned(b,x=>budgetBalance(x.total,x.expense,num,monthPace(x.month))),'grand budgetAllLeft')+
    row('Использовано с учётом внеплановых расходов, %',b=>planned(b,x=>budgetShare(x.expense,x.total,monthPace(x.month))),'key budgetUsed')+'</tbody>'
  const tools=`<tbody><tr class="budgetSwitch"><td colspan="${history.length+1}"><div>
    <div class="flowModes" role="group" aria-label="Показатель по статьям"><b>По статьям</b>${buttons}</div>
    ${budgetLegend(null)}</div></td></tr></tbody>`
  return reportMatrix('История бюджета',history.map(b=>monthLabel(b.month)),summary+tools+'<tbody data-budget-rows>'+budgetRows(history)+'</tbody>',controls)
}
function budgetRows(history){
  const row=(title,fn,tone='component')=>reportLine(title,history.map(fn),tone)
  const keys=new Set(history.flatMap(b=>[...Object.keys(b.plan),...Object.keys(b.actual)]))
  const outside=k=>k.startsWith('Вне плана')
  function display(fact,plan,month){
    const pace=monthPace(month)
    if(ui.budgetMode==='plan')return planAmount(plan)
    if(ui.budgetMode==='balance')return budgetBalance(plan,fact,num,pace)
    if(['ratio','remaining'].includes(ui.budgetMode))return budgetShare(fact,plan,pace,ui.budgetMode==='remaining')
    return budgetColor(fact,plan,num(fact),pace)
  }
  const total=(title,field)=>row(title,b=>{
    const spent=b[field]
    const plan=Object.keys(b.plan).length?b.total:null
    const value=display(spent,plan,b.month)
    if(plan==null||ui.budgetMode==='ratio')return value
    const used=plan>0?'Использовано '+pct(spent/plan):spent>0?'Сверх плана':'Нулевой план'
    return value+'<small class="budgetTotalUse">'+used+'</small>'
  },'grand')
  const groups=extra=>[...keys].filter(k=>outside(k)===extra).sort((a,b)=>a.localeCompare(b,'ru')).map(k=>{
    const tone=['budgetArticle',outside(k)?'budgetExtra':'',ui.budgetMode==='categories'?'budgetParent':''].join(' ')
    const values=row(esc(k),b=>display(b.actual[k]??0,b.plan[k],b.month),tone)
    if(ui.budgetMode!=='categories')return values
    const names=new Set(history.flatMap(b=>Array.from(b.breakdown.get(k)?.keys()||[])))
    if(!names.size)return ''
    return values+[...names].sort((a,b)=>a.localeCompare(b,'ru')).map(name=>
      row(esc(name),b=>num(b.breakdown.get(k)?.get(name)??0),'component budgetCategory')).join('')
  }).join('')
  const articles=groups(false)+total('Итого по бюджету','spent')
  if(!['fact','categories'].includes(ui.budgetMode))return articles
  const extra=groups(true)||row('Вне плана',b=>num(b.extra),'budgetArticle budgetExtra')
  return articles+extra+total('Всего расходов','expense')
}
function budgetCells({name,plan,fact,nextPlan,avg3,count,meanPlan,meanFact,ratio},pace){
  const balance=plan==null?null:plan-fact
  return [esc(name),planAmount(plan,rub),rub(fact),plan>0?`<span class="meterPct" style="--pct:${Math.min(100,Math.max(0,100*fact/plan))}%">${budgetShare(fact,plan,pace)}</span>`:budgetShare(fact,plan,pace),
    balance==null?'—':balanceAmount(balance),
    planAmount(nextPlan,rub),rub(avg3),count,count?planAmount(meanPlan,rub):'—',
    count?rub(meanFact):'—',Number.isFinite(ratio)?budgetColor(ratio,1,pct(ratio),null):'—']
}
function budgetTable(heads,rows,total,extra,combined){
  const groups=[[1,''],[4,monthLabel(ui.m)],[1,monthLabel(shift(ui.m,1))],[1,'Прошлые 3 месяца'],[4,'За все месяцы с планом']]
  const periods=groups.map(([span,name])=>`<th scope="colgroup" colspan="${span}">${name}</th>`).join('')
  const hints=['Статья бюджета','Лимит расходов на выбранный месяц','Расходы за вычетом возвратов','Доля месячного плана, потраченная по статье',
    'План минус расходы. Отрицательная сумма означает перерасход.',
    'Лимит на следующий месяц',
    'Расходы за три предыдущих календарных месяца за вычетом возвратов ÷ 3',
    'Для статьи считаются месяцы с положительным лимитом. Для итога — месяцы с заданным бюджетом.',
    'Сумма планов ÷ число месяцев с планом','Сумма расходов за месяцы с планом ÷ число этих месяцев',
    'Сумма расходов за месяцы с планом ÷ сумма планов за те же месяцы']
  const columns=heads.map((h,i)=>'<th scope="col" title="'+hints[i]+'">'+sortHeading('budget',i,h)+'</th>').join('')
  const captions=['Без расходов вне плана','Общий план','Потрачено','Доля плана','Остаток, ₽','План на '+monthLabel(shift(ui.m,1)),'За 3 мес. в среднем','С планом','План в месяц','Расходы в месяц','За весь период']
  const line=(cells,footer=false,notes=captions)=>'<tr>'+cells.map((v,i)=>
    `<td data-label="${esc(heads[i])}" title="${hints[i]}">${v}${footer?'<small>'+notes[i]+'</small>':''}</td>`).join('')+'</tr>'
  return `<div class="scroll"><table class="budgetTable"><thead><tr class="budgetPeriods">${periods}</tr><tr>${columns}</tr></thead>
    <tbody>${rows.map(r=>line(r)).join('')}</tbody><tfoot>${line(total,true)}
    ${tableRows(heads,[extra])}
    ${line(combined,true,['С внеплановыми',...captions.slice(1)])}</tfoot></table></div>`
}
function budget(){
  const b=budgetFor(ui.m), prev=previous(), avg=fn=>sum(prev,fn)/3
  const {days,elapsed,forecast}=budgetPace(ui.m,b)
  const next=shift(ui.m,1), nextPlan=dataset.data.plans[next]||{}, planned=Object.keys(b.plan).length>0
  const history=budgetMonths()
  const withPlan=history.filter(x=>Object.keys(x.plan).length)
  const keys=[...new Set([...Object.keys(b.plan),...Object.keys(b.actual),...Object.keys(nextPlan),...history.flatMap(x=>Object.keys(x.plan))])].filter(k=>!k.startsWith('Вне плана'))
  const stats=keys.map(k=>{
    const rows=withPlan.filter(x=>x.plan[k]>0), a=sum(rows,x=>x.plan[k]), actual=sum(rows,x=>x.actual[k]||0)
    const plan=b.plan[k]??0,fact=b.actual[k]||0
    return {k,plan,fact,count:rows.length,meanPlan:a/rows.length,meanFact:actual/rows.length,ratio:actual/a,avg3:avg(x=>x.actual[k]||0)}
  })
  const {target,surplus}=savingsFor(b)
  const income=avg(x=>x.income),limit=income*(1-savingsRate()/100)
  const pace=monthPace(ui.m)
  const historyPlan=sum(withPlan,x=>x.total),historyFact=sum(withPlan,x=>x.spent)
  const historyExtra=sum(withPlan,x=>x.extra)
  const totals=includeExtra=>{
    const spent=includeExtra?historyFact+historyExtra:historyFact
    return budgetCells({name:includeExtra?'Всего расходов':'Итого по бюджету',plan:planned?b.total:null,
      fact:includeExtra?b.expense:b.spent,nextPlan:Object.keys(nextPlan).length?sum(Object.values(nextPlan)):null,
      avg3:avg(x=>includeExtra?x.expense:x.spent),count:withPlan.length,meanPlan:historyPlan/withPlan.length,
      meanFact:spent/withPlan.length,ratio:spent/historyPlan},pace)
  }
  const extraRow=['Вне плана','—',rub(b.extra),'—','—','—',rub(avg(x=>x.extra)),'—','—',
    withPlan.length?rub(historyExtra/withPlan.length):'—','—']
  const left=b.total-b.expense
  const savings=flowRatios.savings(b)
  const rate=Number.isFinite(savings)?`<b class="${savings<savingsRate()/100?'neg':'pos'}">${pct(savings)}</b>`:'—'
  return cards(['Остаток',planned?balanceAmount(left):'—',(planned&&Math.round(b.extra*100)?'С учётом внеплановых расходов<br>По плану · '+rub(b.total-b.spent):'Осталось дней · '+(days-elapsed))],
    ['Расходы по бюджету',rub(b.spent),(planned?'<span class="budgetCardUse">'+(b.total>0?'Использовано ':'')+budgetShare(b.spent,b.total,pace)+'</span>':'')+'Вне плана · '+rub(b.extra)],
    ['План',planned?rub(b.total):'Не задан','На следующий месяц · '+(Object.keys(nextPlan).length?rub(sum(Object.values(nextPlan))):'—')],
    ['Прогноз расходов',forecast==null?'—':(planned&&forecast>b.total?'<span class="neg">'+rub(forecast)+'</span>':rub(forecast)),forecast!=null&&planned?(forecast>b.total?'Превышение плана · '+rub(forecast-b.total):'Запас к плану · '+rub(b.total-forecast)):'Без внеплановых расходов'])+
  section('Сбережения за месяц <button class="light budgetJump" data-budget-jump>К статьям</button>',
    cards(['Нормативные сбережения',rub(target),num(savingsRate())+'% от доходов · '+rub(b.income)],['Операционный поток',signed(b.net),'Норма сбережений · '+rate],
      ['Изменение фондов',signed(surplus),'Поток за вычетом нормативных сбережений'],['Лимит расходов',rub(limit),'По среднему доходу за 3 мес. · '+rub(income)]))+
  budgetCharts(b)+section('План и факт по статьям',
    budgetLegend(pace)+
    '<p>Цвет показывает долю использованного плана. За историю сравниваются общие расходы и общий план за одни и те же месяцы.</p>'+
    reportTable('budget',['Статья','План, ₽','Потрачено, ₽','Использовано, %','Остаток, ₽','План, ₽','Средние расходы, ₽','Месяцев с планом','Средний план, ₽','Средние расходы, ₽','Использовано, %'],stats,
      x=>[x.k,b.plan[x.k],x.fact,x.plan>0?x.fact/x.plan:null,x.plan-x.fact,nextPlan[x.k],x.avg3,x.count,x.meanPlan,x.meanFact,x.ratio],
      x=>budgetCells({...x,name:x.k,plan:b.plan[x.k],nextPlan:nextPlan[x.k]},pace),
      (heads,ordered,cells)=>budgetTable(heads,ordered.map(r=>cells(r.item)),totals(false),extraRow,totals(true))))+
  '<p>В пределах плана · '+withPlan.filter(x=>x.spent<=x.total).length+' из '+withPlan.length+' мес.</p>'+budgetHistory(history)+planEditor(ui.includeCurrent?history:budgetMonths(true))
}

export { budget, budgetBalance, budgetColor, budgetHistory, budgetShare, planEditor }
