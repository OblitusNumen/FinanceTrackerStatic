import { operationIndex, between } from './operations.mjs'
import { dataset } from '../state.mjs'

const types=['Доход внешний','Расход','Уменьшение расхода','Доход на капитал','Расход на капитал']
const amount=x=>x.amount*([types[1],types[4]].includes(x.type)?-1:1)
const summaries=new WeakMap()
function flow(month,end='9999-12-31',operations=dataset.data.operations){
  const ops=operationIndex(operations).months.get(month)??[]
  if(end<month+'-31')return summarize(ops.filter(x=>x.date<=end))
  if(!summaries.has(ops))summaries.set(ops,summarize(ops))
  return summaries.get(ops)
}
export function periodFlow(operations,range,until){
  return summarize(between(operations,range.start,range.end<until?range.end:until))
}
const categoryCache=new WeakMap()
export function categoryTotals(ops){
  if(categoryCache.has(ops))return categoryCache.get(ops)
  const totals=new Map()
  for(const op of ops){
    const refund=op.type===types[2]
    const type=refund?types[1]:op.type
    if(!totals.has(type))totals.set(type,new Map())
    const group=totals.get(type)
    group.set(op.category,(group.get(op.category)||0)+(refund?-op.amount:op.amount))
  }
  categoryCache.set(ops,totals)
  return totals
}
function summarize(ops){
  let income=0,expense=0,passive=0,cost=0,gifts=0
  for(const op of ops){
    if(op.type===types[0]){
      income+=op.amount
      if(op.category==='Подарки')gifts+=op.amount
    }else if(op.type===types[1]||op.type===types[2])expense-=amount(op)
    else if(op.type===types[3])passive+=op.amount
    else if(op.type===types[4])cost+=op.amount
  }
  return {ops,income,expense,passive,cost,net:income-expense,capitalFlow:passive-cost,gifts}
}
const flowRatios={
  savings:f=>f.net/f.income,
  coverage:f=>f.capitalFlow/f.expense
}

export { amount, flow, flowRatios, summarize, types }

export const flowIndicators=Object.entries({
  net:'Операционный поток',income:'Доходы',expense:'Расходы',
  passive:'Доходы от капитала',cost:'Расходы на капитал',capitalFlow:'Поток от капитала',
  totalFlow:'Суммарный денежный поток',savings:'Норма сбережений',coverage:'Покрытие расходов капиталом'
}).map(([id,label])=>({id,label,percent:!!flowRatios[id],read:id==='totalFlow'?f=>f.net+f.capitalFlow:flowRatios[id]??(f=>f[id])}))
export const indicators=Object.fromEntries(flowIndicators.map(item=>[item.id,item]))

// Compute the total from the underlying operations, never from monthly percentages.
export function flowColumns(operations,range,until,months){
  const total=periodFlow(operations,range,until)
  const end=range.end<until?range.end:until
  const monthly=months.slice().reverse().map(key=>{
    if(key+'-01'<range.start)
      return periodFlow(operations,{start:range.start,end:key+'-31'},end)
    return flow(key,end,operations)
  })
  return [total,...monthly]
}
