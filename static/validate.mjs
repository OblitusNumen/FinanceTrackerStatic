import {checkMetricData} from './frontend/analytics/formulas.mjs'
import {normalizePortfolioValues} from './frontend/domain/rebalance.mjs'
import {types} from './frontend/domain/cashflow.mjs'
import {today} from './frontend/state.mjs'

const valid=(ok,name)=>{if(!ok)throw Error('Проверьте данные · '+name)}
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const text=x=>typeof x==='string'&&x.trim().length>0
const num=x=>Number.isFinite(x)&&x>=0
const day=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x
const month=x=>typeof x==='string'&&day(x+'-01')
const reserved=['__proto__','constructor','prototype']
function branch(nodes,depth=0,compound=false){
  valid(Array.isArray(nodes)&&depth<=30,'portfolio.children')
  for(const x of nodes){
    valid(obj(x)&&text(x.name)&&(!('locked' in x)||typeof x.locked==='boolean')&&(!('compound' in x)||typeof x.compound==='boolean'),'portfolio')
    if(!compound||x.weight!==undefined)valid(num(x.weight)&&x.weight<=1,'Доля от 0 до 1')
    if('children' in x){
      valid(!compound&&!('kind' in x),'Вложенность актива')
      branch(x.children,depth+1,x.compound)
      continue
    }
    valid(!x.compound&&['gold','custom','stocks','bonds','metals','futures','options'].includes(x.kind),x.name)
    if(['futures','options'].includes(x.kind)){
      valid(text(x.ticker)&&day(x.expiry)&&Number.isInteger(x.lots)&&[x.price,x.entry,x.value,x.step,x.stepPrice].every(num)&&x.step>0&&x.stepPrice>0,x.name)
      if(x.kind==='options')valid(num(x.strike)&&['C','P'].includes(x.option),x.name)
      continue
    }
    if(x.kind==='metals')valid(/^(GLD|SLV|PLT|PLD)RUB_(TOD|TOM|SPT)$/.test(x.ticker),x.name)
    if(x.ticker!=null)valid(typeof x.ticker==='string',x.name)
    if(x.kind==='stocks')valid(typeof x.ticker==='string'&&(x.manual===undefined||num(x.manual)),x.name)
    if(x.kind==='stocks'||x.kind==='metals'||(x.kind==='bonds'&&x.ticker)||['lots','lot','price'].some(k=>k in x)){
      valid(num(x.price)&&Number.isInteger(x.lot)&&x.lot>0&&Number.isInteger(x.lots)&&x.lots>=0&&Number.isFinite(x.price*x.lot*x.lots),x.name)
    }else valid(num(x.value),x.name)
  }
}
export function normalizeLegacy(d){
  const p=d?.portfolio
  if(p&&!p.children&&Array.isArray(p.weights)&&Array.isArray(p.stocks)&&Array.isArray(p.bonds)){
    const {weights,stocks,bonds,gold,...rest}=p
    d.portfolio={...rest,children:[
      {name:'Акции',weight:weights[0],children:stocks.map(x=>({...x,kind:'stocks'}))},
      {name:'Облигации',weight:weights[1],children:bonds.map(x=>({...x,kind:'bonds'}))},
      {name:'Золото',weight:weights[2],kind:'gold',value:gold}
    ]}
  }
  return d
}
export function validate(d){
  valid(obj(d)&&(d.schemaVersion===undefined||d.schemaVersion===1)&&[undefined,'.',','].includes(d.decimalSeparator),'JSON')
  const p=d.portfolio
  valid(obj(p)&&num(p.deposit)&&num(p.target)&&[undefined,true,false].includes(p.allowSales)&&!['weights','stocks','bonds','gold'].some(k=>k in p),'portfolio')
  branch(p.children)
  normalizePortfolioValues(p)
  valid(Array.isArray(d.operations)&&Array.isArray(d.categories)&&obj(d.mapping),'operations, categories, mapping')
  const links=new Set()
  for(const x of d.operations){
    valid(day(x.date)&&Number.isFinite(x.amount)&&types.includes(x.type)&&[x.category,x.bank,x.note].every(s=>typeof s==='string'),'Операция')
    if('goalLink' in x){
      valid(text(x.goalLink)&&x.type==='Расход'&&x.date<=today&&x.amount>0&&!links.has(x.goalLink),'Связь расхода с целью')
      links.add(x.goalLink)
    }
  }
  valid(d.categories.every(x=>Array.isArray(x)&&x.length===2&&x.every(k=>typeof k==='string'))&&Object.values(d.mapping).every(k=>typeof k==='string'),'Категории')
  if('transfers' in d)valid(Array.isArray(d.transfers)&&d.transfers.every(x=>day(x.date)&&Number.isFinite(x.amount)&&x.amount!==0&&typeof (x.note??'')==='string'),'Переводы')
  if('capitalGroups' in d){
    const groups=new Set(),items=new Set()
    valid(Array.isArray(d.capitalGroups)&&d.capitalGroups.length,'Группы капитала')
    for(const g of d.capitalGroups){
      valid(text(g.name)&&!groups.has(g.name)&&Array.isArray(g.items)&&Array.isArray(g.rules)&&g.rules.length===5&&g.rules.every(n=>[-1,0,1].includes(n)),'Группа капитала')
      groups.add(g.name)
      for(const name of g.items){
        valid(text(name)&&!items.has(name)&&!reserved.includes(name)&&name!=='date','Статья капитала')
        items.add(name)
      }
    }
  }
  for(const key of ['capital','plans']){
    valid(obj(d[key]),key)
    for(const [date,row] of Object.entries(d[key]))valid((key==='capital'?day:month)(date)&&obj(row)&&Object.entries(row).every(([k,n])=>!reserved.includes(k)&&Number.isFinite(n)),key+' '+date)
  }
  if('revaluationChecks' in d)valid(obj(d.revaluationChecks)&&Object.entries(d.revaluationChecks).every(([k,v])=>Object.hasOwn(d.capital,k)&&text(v)&&v.length<=1000),'Сверка переоценки')
  const f=d.funds
  valid(obj(f)&&num(f.pause)&&num(f.rate??30)&&(f.rate??30)<=100&&Array.isArray(f.goals),'Цели и фонды')
  for(const g of f.goals){
    valid(text(g.name)&&month(g.start)&&day(g.added)&&[g.price,g.initial,g.monthly].every(num)&&[undefined,'Низкая','Обычная','Высокая'].includes(g.priority),'Цель')
    if('completedOn' in g||'actualCost' in g)valid(!('goalLink' in g)&&day(g.completedOn)&&g.completedOn<=today&&num(g.actualCost),'Дата или стоимость покупки')
    if('goalLink' in g)valid(links.delete(g.goalLink),'Нет связанной операции')
  }
  valid(!links.size,'Нет связанной цели')
  checkMetricData(d)
  return d
}
