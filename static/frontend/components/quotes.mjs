import { decimal } from './format.mjs'
import { reportDate } from '../domain/periods.mjs'

const quotePaths={stocks:'/quotes',bonds:'/bonds',metals:'/metals',futures:'/futures',options:'/options'}
const catalogs={}
function bondCurrency(q){
  if(!q.faceUnit||q.faceUnit==='RUB'&&q.settlement==='RUB')return ''
  return ' · номинал '+q.faceUnit+' · расчёты '+(q.settlement==='RUB'?'в рублях':q.settlement)
}
function quoteSource(q,time){
  return q.field+' · '+(q.date||time)+bondCurrency(q)+(q.rateDate?' · ЦБ '+reportDate(q.rateDate):'')
}
const numPrice=x=>decimal(x,8)+' ₽'
const hasMarketQuote=x=>Object.hasOwn(quotePaths,x.kind)&&!!x.ticker&&x.manual==null

export { bondCurrency, catalogs, hasMarketQuote, numPrice, quotePaths, quoteSource }

// Keep the original quote source intact for export and editing.
export function quoteCaption(source){
  return String(source??'').replace(/\b(\d{4}-\d{2}-\d{2})(T(?=\d{2}:))?/g,
    (match,date,time)=>reportDate(date)+(time?' ':''))
}
