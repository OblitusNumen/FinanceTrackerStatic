import {flowCharts} from './flow-charts.mjs'
import {savingsRate} from '../domain/funds.mjs'
import {spark} from '../components/charts.mjs'
import { dataset, ui } from '../state.mjs'
import { firstOperationMonth, monthLabel, monthSequence, overviewRange, reportDate, today } from '../domain/periods.mjs'
import { categoryTotals, indicators, flowColumns, types } from '../domain/cashflow.mjs'
import { esc, num, ratioPercent, reportChange, reportNumber } from '../components/format.mjs'
import { reportBlock, reportLine, reportMatrix, savingsDisplay } from '../components/reports.mjs'
import { rangeLabel } from './operations.mjs'
import { periodSwitch } from './overview.mjs'

function cashflow(){
  const all=!ui.dashboardRange&&ui.flowPeriod==='all'
  const range=ui.dashboardRange||(all?{start:firstOperationMonth()+'-01',end:today}:
    overviewRange(ui.m,ui.flowPeriod))
  const months=monthSequence(range.start.slice(0,7),range.end.slice(0,7))
  const split=!ui.dashboardRange&&(all||months.length>1)
  const series=flowColumns(dataset.data.operations,range,today,months)
  const total=series[0],columns=split?series:[total]
  const monthName=v=>new Date(v+'-01T12:00').toLocaleString(ui.language,{month:'long'})
  const heads=split?['Итого',...months.slice().reverse().map(key=>all||ui.rolling?monthLabel(key):monthName(key))]:
    [ui.dashboardRange?'Итого':monthName(months[0])]
  const tabs=[['month','Месяц'],['quarter','Квартал'],['year','Год'],['all','Всё время']].map(([key,title])=>
    '<button data-period="'+key+'" class="'+(!ui.dashboardRange&&ui.flowPeriod===key?'':'light')+'">'+title+'</button>').join('')
  const line=(id,style,fmt)=>{
    const {label,read}=indicators[id]
    const mini=split?spark(columns.slice(1).reverse().map(read),label+' · по месяцам',id,savingsRate()/100):''
    return reportLine(mini+label,columns.map(f=>fmt(read(f))),style)
  }
  function savingsCell(ratio){
    const {value,warning}=savingsDisplay(ratio)
    return warning?`<span class="savingsWarning" title="${warning}">${value}</span>`:value
  }
  function categories(index){
    const sets=columns.map(({ops})=>categoryTotals(ops).get(types[index])??new Map())
    return [...sets[0]].sort((a,b)=>b[1]-a[1]).map(([name])=>
      reportLine(esc(name),sets.map(s=>num(s.get(name)||0)),'component')).join('')
  }
  const block=(id,name,fn,index,tone)=>reportBlock(id,name,columns.map(f=>num(fn(f))),categories(index),tone)
  const summary=
    block('externalIncome',indicators.income.label,indicators.income.read,0,'mint')+
    block('expensesNet',indicators.expense.label,indicators.expense.read,1,'sand')+
    '<tbody>'+line('net','grand',reportChange)+
    line('savings','key flowKpi savingsKpi',savingsCell)+'</tbody>'+
    block('capitalIncome',indicators.passive.label,indicators.passive.read,3,'blue')+
    block('capitalCosts',indicators.cost.label,indicators.cost.read,4,'muted')+
    '<tbody>'+line('capitalFlow','blue',reportChange)+
    line('coverage','key flowKpi coverageKpi',ratioPercent)+line('totalFlow','grand',reportChange)+'</tbody>'
  const period=all?'Всё время':ui.flowPeriod==='year'?'Год':ui.flowPeriod==='quarter'?'Квартал '+Math.ceil(+ui.m.slice(5)/3):monthName(ui.m)
  const title=ui.dashboardRange?rangeLabel():all||ui.rolling?reportDate(range.start)+' — '+reportDate(range.end):period+' · '+ui.m.slice(0,4)
  return '<div class="row periodRow">'+tabs+(all||ui.dashboardRange?'':periodSwitch())+'</div>'+flowCharts(total,months,range,series)+reportMatrix(title,heads,summary)

}

export { cashflow }
