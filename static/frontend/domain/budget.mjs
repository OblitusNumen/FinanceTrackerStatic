import { amount, flow, types } from './cashflow.mjs'
import { dataset, ui } from '../state.mjs'
import { sum } from './common.mjs'
import { shift, today } from './periods.mjs'

function budgetFor(month){return monthlyBudget(month,flow(month))}
function monthlyBudget(month,f,data=dataset.data){
  const plan=data.plans[month]||{}, actual=Object.create(null), breakdown=new Map()
  let extra=0
  for(const x of f.ops){
    if(![types[1],types[2]].includes(x.type)) continue
    const key=Object.hasOwn(data.mapping,x.category)?data.mapping[x.category]:'Без статьи'
    actual[key]=(actual[key]||0)-amount(x)
    if(!breakdown.has(key))breakdown.set(key,new Map())
    const categories=breakdown.get(key)
    categories.set(x.category,(categories.get(x.category)||0)-amount(x))
    if(key.startsWith('Вне плана')) extra-=amount(x)
  }
  const total=sum(Object.values(plan)), spent=f.expense-extra
  return {...f,month,plan,actual,breakdown,extra,total,spent}
}
const previous=()=>[1,2,3].map(i=>budgetFor(shift(ui.m,-i)))
function spendingTone(fact,plan,pace){
  if(plan==null||!Number.isFinite(fact))return ''
  if(fact>plan)return 'over'
  const used=plan>0?fact/plan:0
  if(pace===null)return used<.8?'slow':used<1?'steady':'fast'
  if(used<pace)return 'slow'
  return used+1e-12>=pace+.2?'fast':'steady'
}
function monthPace(month){
  if(month<today.slice(0,7))return null
  if(month>today.slice(0,7))return 0
  return +today.slice(8)/new Date(+month.slice(0,4),+month.slice(5),0).getDate()
}
function budgetMonths(current=ui.includeCurrent){
  const periods=new Set([...Object.keys(dataset.data.plans),...dataset.data.operations.map(x=>x.date.slice(0,7))])
  return [...periods].sort().reverse().filter(k=>k<today.slice(0,7)||(current&&k===today.slice(0,7))).map(budgetFor)
}

export { budgetFor, budgetMonths, monthPace, monthlyBudget, previous, spendingTone }
