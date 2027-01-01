import { decimalSeparator } from '../state.mjs'
import { operationDate } from '../domain/periods.mjs'

const $ = id => document.getElementById(id)
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const decimal=(n,digits)=>n.toLocaleString(decimalSeparator()==='.'?'en-US':'ru-RU',{maximumFractionDigits:digits})
const num = n => decimal(Math.round((n+Number.EPSILON*Math.abs(n))*100)/100,2)
const rub = n => num(n)+' ₽'
const pct = n => Number.isFinite(n) ? num(n*100)+'%' : '—'
function signedValue(value,format,showPlus=false){
  if(!Number.isFinite(value))return '—'
  const n=Math.abs(value)<(format===pct ? .00005 : .005)?0:value
  return `<span class="${n<0?'neg':n>0?'pos':'zero'}">${showPlus&&n>0?'+':''}${format(n)}</span>`
}
const signed=n=>signedValue(n,rub,true)
const balanceAmount=n=>signedValue(n,rub)
const ratioPercent=n=>signedValue(n,pct)
const signedPercent=n=>signedValue(n,pct,true)
const reportNumber=v=>!Number.isFinite(v)?'—':num(v)
const reportChange=v=>signedValue(v,num,true)

export { $, balanceAmount, esc, num, operationDate, pct, ratioPercent, reportChange, reportNumber, rub, signed, signedPercent, signedValue }
