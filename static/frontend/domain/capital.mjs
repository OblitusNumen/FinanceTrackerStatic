import { compileMetric } from '../analytics/formulas.mjs'
import { between } from './operations.mjs'
import { dataset } from '../state.mjs'
import { sum } from './common.mjs'
import { reportDate, serial, today } from './periods.mjs'
import { summarize } from './cashflow.mjs'

const capitalMetrics=['Общий капитал','Финансовый капитал','Свободные средства','Всего долгов','Имущество за вычетом ипотеки']
function capitalGroups(data=dataset.data){
  const groups=structuredClone(data.capitalGroups??[
    {name:'Ликвидные средства',rules:[1,1,1,0,0],items:capitalKeys.slice(2,5)},
    {name:'Прочие финансовые активы',rules:[1,1,0,0,0],items:[...capitalKeys.slice(0,2),...capitalKeys.slice(5,7)]},
    {name:'Долги',rules:[-1,-1,0,1,0],items:['Прочие долги']},
    {name:'Кредитные карты',rules:[-1,-1,-1,1,0],items:['Кредитка']},
    {name:'Имущество',rules:[1,0,0,0,1],items:capitalKeys.slice(10)}
  ])
  // Older configurations combined mortgage and financial debt.
  const mortgage=groups.find(g=>g.items.includes('Ипотека'))
  const rules=[-1,0,0,1,-1]
  if(mortgage?.items.length===1) mortgage.rules=rules
  else if(mortgage||!data.capitalGroups||Object.values(data.capital).some(row=>Object.hasOwn(row,'Ипотека'))){
    if(mortgage)mortgage.items=mortgage.items.filter(k=>k!=='Ипотека')
    let name='Ипотека'
    while(groups.some(g=>g.name===name))name+=' (имущество)'
    groups.push({name,rules,items:['Ипотека']})
  }
  const known=new Set(groups.flatMap(g=>g.items))
  const extra=[...new Set(Object.values(data.capital).flatMap(Object.keys))].filter(k=>!known.has(k))
  if(extra.length){
    const base=groups.find(g=>g.name==='Без группы'&&String(g.rules)==='1,1,0,0,0')
    if(base)base.items.push(...extra)
    else{
      let name='Без группы'
      while(groups.some(g=>g.name===name))name+=' *'
      groups.push({name,items:extra,rules:[1,1,0,0,0]})
    }
  }
  return groups
}
function snapshots(source=dataset.data.capital,groups=capitalGroups()){
  return Object.keys(source).sort().map(date=>{
    const row=source[date]
    const amounts=groups.map(g=>sum(g.items,k=>Object.hasOwn(row,k)?row[k]:0))
    const [total,financial,liquid,debts,property]=capitalMetrics.map((_,i)=>sum(groups.map((g,j)=>amounts[j]*g.rules[i])))
    return {date,row,amounts,debts,property,liquid,total,financial}
  })
}
const revaluation=(change,net,capitalFlow)=>change==null?null:change-net-capitalFlow
const through=month=>month<today.slice(0,7)?month+'-31':today
function balances(month,end=through(month)){
  const s=snapshots().filter(x=>x.date<=end).at(-1)
  if(!s)return null
  const ops=between(dataset.data.operations,s.date,end)
  const delta=summarize(ops).net
  return {date:s.date,financial:s.financial+delta,delta,snapshot:s}
}
export function liquidityAt(date=today){
  const balance=balances(date.slice(0,7),date)
  if(!balance)return null
  const entries=between(dataset.data.transfers??[],balance.date,date)
  const transfers=sum(entries,x=>x.amount)
  const extrapolated=entries.length>0
  return {...balance,transfers,extrapolated,value:balance.snapshot.liquid+balance.delta+transfers}
}
function capitalAt(points,date){
  const next=points.findIndex(p=>p.date>=date)
  if(next>=0&&points[next].date===date)return points[next].total
  const i=next<0?points.length-1:next
  if(i<1)return null
  const left=points[i-1],right=points[i]
  const fraction=(Date.parse(date)-Date.parse(left.date))/(Date.parse(right.date)-Date.parse(left.date))
  // Compound growth is undefined across zero or negative balances.
  const value=left.total>0&&right.total>0
    ?left.total*(right.total/left.total)**fraction
    :left.total+(right.total-left.total)*fraction
  return Number.isFinite(value)?value:null
}
function capitalPeriod(range,until=today,points=snapshots(),operations=dataset.data.operations){
  if(points.length<2||range.start>until)return null
  const last=range.end>until?until:range.end
  // Snapshots represent the start of the day. Include operations on the final selected day.
  const end=new Date(Date.parse(last)+86400000).toISOString().slice(0,10)
  const start=range.start<points[0].date?points[0].date:range.start
  if(start>=end)return null
  const opening=capitalAt(points,start),closing=capitalAt(points,end)
  if(opening==null||closing==null)return null
  const change=closing-opening
  const {net,capitalFlow,passive,cost}=summarize(between(operations,start,last))
  const right=points.find(p=>p.date>=end)
  const estimated=[start,end].some(date=>!points.some(p=>p.date===date))
  const method=!right?'Экстраполяция · ':estimated?'Интерполяция · ':''
  const source=right&&right.date>until?' · учтён будущий снимок на '+reportDate(right.date):''
  const note=method+reportDate(start)+' — '+reportDate(last)+source
  return {change,net,capitalFlow,passive,cost,revaluation:revaluation(change,net,capitalFlow),note}
}
const capitalKeys=['Вклады','Брокерские счета','Накопительные счета','Остатки на картах','Наличные','Монеты','Выданные займы','Ипотека','Кредитка','Прочие долги','Квартира','Автомобиль']

export { balances, capitalAt, capitalGroups, capitalMetrics, capitalPeriod, revaluation, snapshots }

// The stored expression is the explained part, never the calculated residual.
export function reconcileCapital(formula,current,previous){
  if(!previous||!formula?.trim())return null
  const refs={get(id){
    const match=/^(now|prev):(.+)$/.exec(id)
    if(!match)throw Error('Неизвестная ссылка на статью')
    const row=(match[1]==='now'?current:previous).row
    const name=match[2]
    if(!Object.hasOwn(current.row,name)&&!Object.hasOwn(previous.row,name))throw Error('Статья не найдена')
    return {read:()=>Object.hasOwn(row,name)?row[name]:0}
  }}
  const expression=formula.trim().replace(/^=/,'')
  if(expression.replace(/\[(?:[^\]]|\]\])+\]/g,'').includes(','))throw Error('Используйте точку для дробной части')
  const explained=compileMetric(expression,refs,{allowConstant:true}).read()
  if(!Number.isFinite(explained))throw Error('Проверьте формулу и деление на ноль')
  const raw=current.revaluation-explained
  const delta=Math.sign(raw)*Math.round(Math.abs(raw)*100)/100||0
  const reason=delta>0?'Возможны неучтённые доходы':delta<0?'Возможны неучтённые расходы':'Переоценка совпадает с отчётами.'
  return {explained,delta,reason}
}

export const days=(x,y)=>(Date.parse(y.date)-Date.parse(x.date))/86400000
export function capitalChanges(points,operations){
  const rows=points.map(p=>({...p}))
  const monthPart=date=>(+date.slice(8)-1)/new Date(+date.slice(0,4),+date.slice(5,7),0).getDate()
  let cumulative=0
  rows.forEach((x,i)=>{
    if(!i){x.cumulative=0;return}
    const prev=rows[i-1]
    const {net,capitalFlow}=summarize(between(operations,prev.date,x.date).filter(o=>o.date<x.date))
    const diff=x.total-prev.total,d=days(prev,x)
    const change=revaluation(diff,net,capitalFlow)
    cumulative+=change
    const months=serial(x.date)-serial(prev.date)+monthPart(x.date)-monthPart(prev.date)
    Object.assign(x,{diff,net,capitalFlow,d,months,cumulative,revaluation:change,rate:diff/prev.total,dailyRate:(x.total/prev.total)**(1/d)-1})
  })
  return rows
}
