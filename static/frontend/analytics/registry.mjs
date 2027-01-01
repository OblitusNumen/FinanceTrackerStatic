import { categoryTotals, flow, flowIndicators, types } from '../domain/cashflow.mjs'
import { capitalGroups, capitalMetrics, capitalPeriod, snapshots } from '../domain/capital.mjs'
import { fundMonth, goalPlans, savingsFor } from '../domain/funds.mjs'
import { sum } from '../domain/common.mjs'
import { dataset } from '../state.mjs'
import { compileMetric } from './formulas.mjs'
import { firstOperationMonth, monthSequence, overviewRange, today } from '../domain/periods.mjs'
import { monthlyBudget } from '../domain/budget.mjs'

function metricCatalog(data=dataset.data){
  const list=[]
  function add(id,group,label,read,percent=false){
    list.push({id,group,label,read,percent})
  }
  const flows='Денежный поток'
  for(const {id,label,read,percent} of flowIndicators)
    add(id,flows,label,r=>r.f&&read(r.f),percent)
  for(const [i,key] of ['total','financial','liquid','debts','property'].entries())
    add(key,'Капитал',capitalMetrics[i],r=>r.snapshot?.[key])
  add('cumulative','Капитал','Накопленная переоценка',r=>r.cumulative)
  add('change','Капитал','Изменение капитала',r=>r.delta?.change)
  add('revaluation','Капитал','Переоценка',r=>r.delta?.revaluation)
  for(const [i,g] of capitalGroups(data).entries()){
    add('group:'+g.name,'Группы капитала',g.name,r=>r.snapshot?.amounts[i])
    for(const k of g.items)add('item:'+k,'Статьи капитала',k,r=>r.snapshot?.row[k])
  }
  add('plan','Бюджет','План расходов за месяц',r=>r.plan)
  add('spent','Бюджет','Расходы по бюджету',r=>r.f?.spent)
  add('extra','Бюджет','Расходы вне плана',r=>r.f?.extra)
  add('left','Бюджет','Остаток бюджета',r=>r.plan-r.f?.spent)
  add('allLeft','Бюджет','Остаток с внеплановыми расходами',r=>r.plan-r.f?.expense)
  add('usage','Бюджет','Использовано бюджета без внеплановых расходов',r=>r.f?.spent/r.plan,true)
  add('usageAll','Бюджет','Использовано с внеплановыми расходами',r=>r.f?.expense/r.plan,true)
  const funds='Цели и фонды'
  add('target',funds,'Нормативные сбережения',r=>r.f&&savingsFor(r.f,data.funds.rate??30).target)
  add('surplus',funds,'Изменение фондов',r=>r.f&&savingsFor(r.f,data.funds.rate??30).surplus)
  add('fund:balance',funds,'Баланс фондов',r=>r.funds?.balance)
  add('fund:bought',funds,'Покупки по целям',r=>r.funds?.bought)
  add('fund:actual',funds,'Взносы по целям · факт',r=>r.funds?.actual)
  add('fund:monthly',funds,'Взносы по целям · план',r=>r.funds?.monthly)
  add('fund:gap',funds,'Профицит / дефицит взносов',r=>r.funds?.gap)
  add('fund:reserved',funds,'Накоплено по целям',r=>r.funds?.reserved)
  add('fund:available',funds,'Доступно в фондах',r=>r.funds?.available)
  add('fund:price',funds,'Стоимость активных целей',r=>r.funds&&sum(r.funds.goals,g=>g.price))
  add('fund:left',funds,'Осталось накопить по целям',r=>r.funds&&sum(r.funds.goals,g=>g.left))
  const articles=new Set([...Object.values(data.mapping),...Object.values(data.plans).flatMap(Object.keys)])
  for(const k of [...articles].sort((a,b)=>a.localeCompare(b,'ru'))){
    add('actual:'+k,'Расходы по статьям',k,r=>r.f?(r.f.actual[k]??0):null)
    if(!k.startsWith('Вне плана'))add('plan:'+k,'План по статьям',k,r=>r.f?.plan[k])
  }
  const categories=new Map()
  for(const o of data.operations){
    const type=o.type===types[2]?types[1]:o.type
    categories.set(type+' · '+o.category,{type,category:o.category})
  }
  for(const [name,{type,category}] of [...categories].sort(([a],[b])=>a.localeCompare(b,'ru'))){
    add('op:'+name,'Категории операций',name,r=>r.f&&(categoryTotals(r.f.ops).get(type)?.get(category)??0))
  }
  const base=new Map(list.map(item=>[item.id,item]))
  for(const f of data.formulas||[]){
    const compiled=compileMetric(f.expression,base)
    list.push({id:'formula:'+f.name,label:f.name,group:'Мои формулы',percent:f.unit==='%',...compiled})
  }
  const order=['Мои формулы',flows,'Капитал','Бюджет',funds,'Группы капитала','Статьи капитала','План по статьям','Расходы по статьям','Категории операций']
  return list.sort((a,b)=>order.indexOf(a.group)-order.indexOf(b.group))
}
function metricSeries(selected,windowMonths,data=dataset.data,until=today){
  const allPoints=snapshots(data.capital,capitalGroups(data)),points=allPoints.filter(p=>p.date<=until)
  const snaps=new Map(points.map(p=>[p.date.slice(0,7),p]))
  const firstOp=firstOperationMonth(data.operations,until),last=until.slice(0,7)
  const first=[firstOp,...snaps.keys(),...Object.keys(data.plans)].sort()[0]
  const months=monthSequence(first,last)
  const ids=selected.flatMap(x=>x.deps||[x.id])
  const plans=ids.some(id=>id.startsWith('fund:'))?goalPlans(data):null
  const needsCapital=ids.some(id=>['change','revaluation','cumulative'].includes(id))
  let cumulative=0,balance=0
  const result=months.map(month=>{
    const f=month>=firstOp||data.plans[month]?monthlyBudget(month,flow(month,until,data.operations),data):null
    const row={month,f,plan:f&&Object.keys(f.plan).length?f.total:undefined,snapshot:snaps.get(month)}
    if(plans&&month>=firstOp){
      row.funds=fundMonth(plans,month,f,balance,data.funds.rate??30,data.funds.pause)
      balance=row.funds.balance
    }
    if(needsCapital){
      row.delta=capitalPeriod(overviewRange(month,'month',null,until,false),until,allPoints,data.operations)
      if(row.delta)row.cumulative=cumulative+=row.delta.revaluation
    }
    row.values=selected.map(x=>{const v=x.read(row);return Number.isFinite(v)?v:null})
    return row
  })
  const start=result.findIndex(r=>r.values.some(v=>v!=null))
  return start<0?[]:result.slice(start).slice(-windowMonths)
}

export { metricCatalog, metricSeries }
