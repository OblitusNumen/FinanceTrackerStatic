import { dataset } from '../state.mjs'
import { monthSequence, operationDate, serial, shift, today } from './periods.mjs'
import { sum } from './common.mjs'
import { flow, summarize } from './cashflow.mjs'

const savingsRate=()=>dataset.data.funds.rate??30
function savingsFor(f,rate=savingsRate()){
  const target=f.income*rate/100
  return {target,surplus:f.net-target}
}
function goalReady(goal){
  const remaining=Math.max(0,goal.price-goal.initial)
  if(!remaining)return goal.start
  if(!goal.monthly)return '—'
  return shift(goal.start,Math.max(0,Math.ceil(remaining/goal.monthly-1e-10)-1))
}
function goalPlans(data=dataset.data){
  const links=new Map(data.operations.filter(o=>o.goalLink).map(o=>[o.goalLink,o]))
  return data.funds.goals.map((goal,index)=>{
    const ready=goalReady(goal)
    const purchase=goal.completedOn?{date:goal.completedOn,amount:goal.actualCost}:links.get(goal.goalLink)
    return {...goal,index,ready,priority:goal.priority||'Обычная',purchase}
  })
}
function goalPeriod(plans,month,pause=dataset.data?.funds.pause){
  const archive=[],goals=[]
  let monthly=0,bought=0,opening=0,released=0
  for(const x of plans){
    const paid=x.purchase?.date.slice(0,7)
    const n=Math.max(0,serial(month)-serial(x.start)+1)
    const savedAt=k=>k>0?Math.min(x.price,x.initial+x.monthly*k):0
    const saved=savedAt(n),left=Math.max(0,x.price-saved)
    const contribution=n?Math.max(0,saved-(n===1?x.initial:savedAt(n-1))):0
    if(!paid||paid>=month){
      monthly+=contribution
      if(n===1)opening+=Math.min(x.initial,x.price)
    }
    if(paid&&paid<=month){
      archive.push(x)
      if(paid===month){bought+=x.purchase.amount;released+=saved}
      continue
    }
    const wait=new Date(Date.parse(x.added)+86400000*pause).toISOString().slice(0,10)
    goals.push({...x,saved,left,wait,contribution})
  }
  return {goals,archive,monthly,bought,opening,released,reserved:sum(goals,x=>x.saved)}
}
function purchaseQueue(goals,balance,month){
  const saving=x=>x.left>0||x.start>month
  goals.sort((a,b)=>Number(saving(a))-Number(saving(b))||
    goalRank(b)-goalRank(a)||a.ready.localeCompare(b.ready)||a.start.localeCompare(b.start)||
    b.price-a.price||a.index-b.index)
  let stopped=false
  for(const x of goals){
    x.canBuy=false
    x.blocked=false
    if(saving(x)){x.state='saving';x.status='Копим';continue}
    if(stopped||Math.round((balance-x.price)*100)<0){
      x.blocked=true
      x.state=stopped?'waiting':'short'
      x.status=stopped?'Ждёт очереди':'Не хватает в фондах'
      stopped=true
      continue
    }
    balance-=x.price
    x.purchaseLimit=balance+x.price
    x.canBuy=today>=x.wait
    x.state=x.canBuy?'ready':'waiting'
    x.status=x.canBuy?'Можно купить':'Пауза до '+operationDate(x.wait)
  }
}
function fundsFor(month,end='9999-12-31'){
  const ops=dataset.data.operations.filter(x=>x.date<=end&&x.date.slice(0,7)<=month)
  const first=ops.reduce((a,x)=>a<x.date?a:x.date,month+'-31').slice(0,7)
  const total=summarize(ops),balance=savingsFor(total).surplus
  const plans=goalPlans(),period=goalPeriod(plans,month)
  purchaseQueue(period.goals,balance,month)
  return {first,total,balance,plans,...period,available:balance-period.reserved}
}
function contributionStats(period){
  const actual=period.change+period.bought
  return {...period,actual,gap:actual-period.monthly,available:period.balance-period.reserved}
}
function goalStatusRank(x){
  if(x.canBuy)return 4
  if(x.state==='saving')return 0
  if(x.blocked)return x.state==='short'?2:1
  return 3
}
const goalRank=x=>['Низкая','Обычная','Высокая'].indexOf(x.priority)

export { contributionStats, fundsFor, goalPeriod, goalPlans, goalRank, goalStatusRank, purchaseQueue, savingsFor, savingsRate }

export function fundMonth(plans,month,summary,opening,rate=savingsRate(),pause){
  const change=savingsFor(summary,rate).surplus
  return contributionStats({...goalPeriod(plans,month,pause),change,balance:opening+change})
}

export function fundColumns(f,month,rate=savingsRate()){
  const months=monthSequence(f.first,month)
  const columns=months.map(key=>flow(key,undefined,f.total.ops))
  let balance=0
  const periods=months.map((key,i)=>{
    const row=fundMonth(f.plans,key,columns[i],balance,rate)
    balance=row.balance
    return row
  })
  // Sum movements. For balances use the closing value, never a sum of snapshots.
  const total=contributionStats({
    balance:f.balance,reserved:f.reserved,change:savingsFor(f.total,rate).surplus,
    monthly:sum(periods,x=>x.monthly),bought:sum(periods,x=>x.bought)
  })
  return {months:months.reverse(),columns:[f.total,...columns.reverse()],periods:[total,...periods.reverse()]}
}
