import { dataset, ui, today } from '../state.mjs'

const serial = m => Number(m.slice(0,4))*12+Number(m.slice(5,7))-1
function shift(m,n){
  const k=serial(m)+n
  return Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0')
}
function monthSequence(first,last){
  return Array.from({length:serial(last)-serial(first)+1},(_,i)=>shift(first,i))
}
function firstOperationMonth(operations=dataset.data.operations,until=today){
  return operations.reduce((first,x)=>x.date<first?x.date:first,until).slice(0,7)
}
function overviewRange(month,mode,custom,until=today,sliding=ui.rolling){
  if(mode==='custom')return custom
  const length={month:1,quarter:3,year:12}[mode]
  if(sliding){
    const monthEnd=new Date(Date.parse(shift(month,1)+'-01')-86400000).toISOString().slice(0,10)
    const end=monthEnd<until?monthEnd:until
    const base=shift(end.slice(0,7),-length)
    const boundary=Date.parse(shift(base,1)+'-01')
    const start=end===monthEnd?shift(month,1-length)+'-01':
      new Date(Math.min(boundary,Date.parse(base+'-01')+Number(end.slice(8))*86400000)).toISOString().slice(0,10)
    return {start,end}
  }
  const first=shift(month,-((Number(month.slice(5))-1)%length))
  const last=new Date(Date.parse(shift(first,length)+'-01')-86400000).toISOString().slice(0,10)
  const start=first+'-01'
  return {start,end:start<=until&&last>until?until:last}
}
const reportDate=d=>ui.dateFormat==='iso'?d:d.split('-').reverse().join('.')
const formatter=options=>Object.fromEntries(['ru','en'].map(lang=>[lang,new Intl.DateTimeFormat(lang==='en'?'en-GB':'ru',options)]))
const monthFormatter=formatter({month:'short'})
function monthLabel(key){
  if(ui.dateFormat==='iso'||key==='—')return key
  if(ui.dateFormat==='dmy')return reportDate(key)
  return monthFormatter[ui.language].format(new Date(key+'-01T12:00'))+' '+key.slice(0,4)
}

export { firstOperationMonth, monthLabel, monthSequence, overviewRange, reportDate, serial, shift, today }

const operationDay=formatter({day:'numeric',month:'long'})
function operationDate(date){
  if(ui.dateFormat!=='local')return reportDate(date)
  const year=date.slice(0,4)
  const day=operationDay[ui.language].format(new Date(date+'T12:00'))
  return day+(year===today.slice(0,4)?'':' '+year)
}
export { operationDate }
