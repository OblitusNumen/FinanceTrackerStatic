import { analyzePortfolio } from './rebalance.mjs'
import { dataset } from '../state.mjs'

const value=x=>x.manual??x.price*x.lot*x.lots
function portfolio(){return analyzePortfolio(dataset.data.portfolio)}

export { portfolio, value }

const normalizeAsset=text=>String(text??'').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]/gu,'')
export function findHoldings(port,query){
  const words=query.trim().split(/\s+/).map(normalizeAsset).filter(Boolean)
  if(!words.length)return []
  const exact=words.join('')
  const paths=new Map([['',[]]])
  const hits=[]
  for(const {node,id,parent,amount} of port.nodes){
    const path=paths.get(parent)
    if(node.children){
      paths.set(id,[...path,node.name])
      continue
    }
    const ids=[node.ticker,node.isin].map(normalizeAsset)
    const name=normalizeAsset(node.name)
    const keys=[name,...ids,...[node.title,node.latin,node.reg,node.board].map(normalizeAsset)]
    const fields=keys.concat(path.map(normalizeAsset))
    if(!words.every(word=>fields.some(key=>key.includes(word))))continue
    const rank=ids.includes(exact)||name===exact?0:keys.some(key=>key.startsWith(exact))?1:
      words.every(word=>keys.some(key=>key.includes(word)))?2:3
    hits.push({id,node,amount,path,rank})
  }
  return hits.sort((a,b)=>a.rank-b.rank||b.amount-a.amount)
}
