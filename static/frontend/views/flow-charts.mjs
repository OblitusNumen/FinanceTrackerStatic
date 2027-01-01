import {dataset,ui} from '../state.mjs'
import {amount,categoryTotals,types,flowRatios,flow} from '../domain/cashflow.mjs'
import {shift,monthLabel,reportDate,today} from '../domain/periods.mjs'
import {savingsRate} from '../domain/funds.mjs'
import {monthPace} from '../domain/budget.mjs'
import {esc,rub,pct} from '../components/format.mjs'
import {panel,ring,plot,hint,ink} from '../components/charts.mjs'

function colored(entries,names){
  const colors=new Map([...new Set(names)].sort().map((key,i)=>[key,ink(i)]))
  return Array.from(entries,([key,value])=>[key,value,colors.get(key)])
}
const monthsBefore=m=>Array.from({length:12},(_,i)=>shift(m,i-11))
function heatmap(months,ops,range){
  const days=new Map()
  for(const o of ops)days.set(o.date,(days.get(o.date)||0)+amount(o))
  const max=Math.max(1,...Array.from(days.values(),Math.abs))
  return '<small>Итог дня с учётом капитала. Зелёный — приток, красный — отток. Нажмите день для просмотра операций.</small><div class="vizCalendar">'+months.map(key=>{
    const first=new Date(key+'-01T12:00')
    const n=new Date(first.getFullYear(),first.getMonth()+1,0).getDate()
    let html='<b>'+monthLabel(key)+'</b><div>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<small>'+x+'</small>').join('')
    for(let i=1;i<=n;i++){
      const date=key+'-'+String(i).padStart(2,'0'),v=days.get(date)||0
      const disabled=date<range.start||date>range.end||date>today
      const bg=v?'rgba('+(v<0?'201,65,68':'25,151,115')+','+(.12+.46*Math.sqrt(Math.abs(v)/max))+')':'#eff3f4'
      html+=`<button ${disabled?'disabled':''} style="${i===1?'grid-column:'+((first.getDay()+6)%7+1)+';':''}background:${bg}" data-day="${date}" ${hint(reportDate(date)+' · '+rub(v))}>${i}</button>`
    }
    return '<div>'+html+'</div></div>'
  }).join('')+'</div>'
}
export function flowCharts(total,months,range,allColumns){
  const yearly=months.length===1
  const keys=yearly?monthsBefore(months[0]):months
  const rows=yearly?keys.map(k=>k===months[0]?total:flow(k,today)):allColumns.slice(1).reverse()
  const labels=keys.map(monthLabel)
  const period=yearly?'<small>За 12 месяцев по '+monthLabel(months[0])+'</small>':''
  const action=i=>name=>`data-filter-kind="${i}" data-category="${esc(name)}" data-from="${range.start}" data-to="${range.end>today?today:range.end}"`
  const parts=categoryTotals(total.ops)
  const categories=i=>colored(parts.get(types[i])||[],dataset.data.operations
    .filter(o=>o.type===types[i]||(i===1&&o.type===types[2])).map(o=>o.category))
  function capitalRing(){
    const deductions={name:'Расходы на капитал',value:total.cost,action:action(4)('')}
    return ring('Поток от капитала',categories(3),total.capitalFlow,{
      action:action(3),sub:'После расходов',deductions
    })
  }
  const trends='<section class="vizPanel savingsCoverage"><div class="vizBody">'+period+`<div class="flowTrends">
      <div><h3>Норма сбережений</h3>${plot(labels,[
        {name:'Факт',hatchAgainst:1,values:rows.map(flowRatios.savings),color:'#19836c'},
        {name:'Цель',values:rows.map(()=>savingsRate()/100),color:'#ad6827',dashed:true}
      ],pct)}</div>
      <div><h3>Покрытие расходов капиталом</h3>${plot(labels,[
        {name:'Поток от капитала',values:rows.map(x=>x.capitalFlow),color:'#19836c',hatchAgainst:1,fillToZero:true},
        {name:'Расходы',values:rows.map(x=>x.expense),color:'#ad6827',dashed:true}
      ])}<small>Из доходов от капитала вычтены расходы на капитал. Обычные расходы учитывают возвраты.</small></div>
    </div>`+'</div></section>'
  return trends+panel('flow',[
    ['Категории',()=>'<div class="vizRings">'+[[0,'Доходы',total.income],[1,'Расходы',total.expense]].map(([i,title,v])=>ring(title,categories(i),v,{action:action(i)})).join('')+capitalRing()+'</div>'],
    ['По дням',()=>heatmap(months,total.ops,range)]
  ],'<small>'+reportDate(range.start)+' — '+reportDate(range.end>today?today:range.end)+'</small>',{foldable:false})
}
export function budgetRing(b,compact=false,pace=monthPace(b.month)){
  const entries=Object.entries(b.actual).filter(([k])=>!k.startsWith('Вне плана'))
  const planned=Object.keys(b.plan).length>0
  const left=b.total-b.spent
  const center=planned?rub(Math.abs(left)):rub(b.spent)
  const size=Math.min(13,Math.max(6,104/center.length))
  return ring('Расходы по бюджету',colored(entries,Object.values(dataset.data.mapping)),b.spent,{
    budget:b.total,pace,compact,center:compact?`<span class="budgetCenter${left<0&&planned?' neg':''}" style="font-size:${size}cqw">${center}</span>`:b.total?pct(b.spent/b.total):rub(b.spent),
    sub:compact?(planned?(left<0?'Перерасход':'Остаток бюджета'):'Потрачено'):b.total?(left<0?'Перерасход ':'Остаток ')+rub(Math.abs(left)):'Без плана'
  })
}
export function budgetCharts(b){
  const pace=monthPace(b.month)
  function daily(){
    const n=new Date(+b.month.slice(0,4),+b.month.slice(5),0).getDate()
    const days=Array.from({length:n},(_,i)=>i+1),values=days.map(()=>0)
    for(const o of b.ops)if(o.type===types[1]||o.type===types[2])values[+o.date.slice(8)-1]-=amount(o)
    const count=b.month===today.slice(0,7)?+today.slice(8):pace===0?0:n
    let sum=0
    const actual=days.map(d=>d<=count?sum+=values[d-1]:null)
    return plot(days.map(d=>d+' дн.'),[
      {name:'Все расходы, включая внеплановые',values:actual,hatchAgainst:b.total?1:null,lowerBetter:true,color:'#197963'},
      ...(b.total?[{name:'Плановый темп',values:days.map(d=>d*b.total/n),color:'#667ba3',dashed:true}]:[]),
      ...(count&&count<n?[{name:'Прогноз по среднему за день',hatchAgainst:b.total?1:null,lowerBetter:true,forecast:true,values:days.map(d=>d>=count?sum*d/count:null),color:'#c67a38',dashed:true}]:[])
    ])
  }
  return panel('budget',[['Исполнение',()=>'<div class="budgetWheel">'+budgetRing(b)+'</div><small>Серый сектор — остаток. Красная дуга — перерасход. Метка на кольце показывает, какая часть текущего месяца прошла.</small>'],['Расходы по дням',daily]],'',{foldable:false})
}
