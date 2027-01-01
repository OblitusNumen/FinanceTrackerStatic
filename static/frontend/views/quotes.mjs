import { catalogs, hasMarketQuote, quotePaths, quoteSource } from '../components/quotes.mjs'
import { reportDate } from '../domain/periods.mjs'
import { request } from '../storage/api.mjs'
import { dataset, ui } from '../state.mjs'
import { analyzePortfolio, isDerivative } from '../domain/rebalance.mjs'
import { historyTree, treeDirty, treeSummary } from './portfolio.mjs'
import { $ } from '../components/format.mjs'
import { save } from '../actions.mjs'
import { portfolio } from '../domain/portfolio.mjs'

async function portfolioBonds(rows){
  const quotes=Object.create(null)
  const symbols=[...new Set(rows.map(x=>x.ticker))]
  let time, failure, missingRate=false
  for(let i=0;i<symbols.length;i+=20){
    let pending=symbols.slice(i,i+20)
    for(let attempt=0;attempt<2&&pending.length;attempt++){
      try{
        const result=await request('/bonds?securities='+pending.map(encodeURIComponent).join(','))
        missingRate ||= result.missing?.includes('Курс ЦБ')
        Object.assign(quotes,result.quotes)
        time=result.time
        pending=pending.filter(id=>!quotes[id])
      }catch(err){failure=err}
    }
  }
  if(!time&&failure)throw failure
  return {quotes,time,missingRate}
}
async function refresh(){
  if(ui.refreshingQuotes)return
  ui.refreshingQuotes=true
  updateQuoteCard()
  const startVersion=dataset.version
  try{
    const next=structuredClone(dataset.data)
    let count=0, skipped=[], failures=[], latestTime, rateWarning=''
    for(const kind of Object.keys(quotePaths)){
      const rows=analyzePortfolio(next.portfolio).leaves.map(r=>r.node).filter(x=>x.kind===kind).filter(hasMarketQuote)
      if(!rows.length)continue
      let response
      try{response=await (kind==='bonds'?portfolioBonds(rows):request(quotePaths[kind]))}
      catch(err){
        failures.push(err.message)
        skipped.push(...rows.map(x=>x.ticker))
        continue
      }
      const {quotes,time,missing}=response
      if(response.missingRate&&rows.some(x=>!quotes[x.ticker]))rateWarning='Нет курса ЦБ для части облигаций. '
      if(kind!=='bonds')catalogs[kind]={quotes,time,missing,stamp:Date.now()}
      for(const x of rows){
        const q=quotes[x.ticker]
        if(!q||(!isDerivative(kind)&&q.lot!==x.lot)){skipped.push(x.ticker);continue}
        if(q.rateDate)rateWarning='Курс ЦБ на '+reportDate(q.rateDate)+'. '
        x.price=q.price
        if(isDerivative(kind)){
          x.step=q.step
          x.stepPrice=q.stepPrice
          x.expiry=q.expiry
        }else if(kind!=='stocks')x.value=+(x.price*x.lot*x.lots).toFixed(6)
        if(kind==='bonds')x.board=q.board
        x.source=quoteSource(q,time)
        count++
      }
      latestTime=time
    }
    if(!count&&failures.length)throw Error(failures[0])
    if(!count)throw Error(rateWarning+'Нет подходящих цен. Проверьте тикеры и размеры лотов.')
    if(dataset.version!==startVersion||treeDirty()||$('modal').open)throw Error('Данные редактируются. Повторите обновление цен.')
    if(!skipped.length)next.portfolio.updated=latestTime
    historyTree.length=0
    await save(next,rateWarning+'Обновлено позиций · '+count+(skipped.length?' · Пропущены '+skipped.join(', '):''))
  }finally{ui.refreshingQuotes=false;updateQuoteCard()}
}
function updateQuoteCard(){
  const card=document.querySelector('#treeSummary article')
  if(!card)return
  const template=document.createElement('div')
  template.innerHTML=treeSummary(portfolio())
  card.innerHTML=template.querySelector('article').innerHTML
}

export { refresh }
