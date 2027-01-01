// Allocate by the actual tree. All cash amounts below are in kopecks.
function recommend(port,cash,allowSales){
  const cents=v=>Math.round(v*100+1e-8)
  const budget=cents(cash)
  const basis=port.total+cash
  const root={children:[],trade:0}
  const index=new Map([['',root]])
  const positions=[]
  const categories=[]
  for(const r of port.nodes){
    const x=r.node
    const parent=index.get(r.parent)
    const goal=r.member?null:cents(basis*r.target)
    const gap=r.member?null:goal-cents(r.amount)
    const row={...r,goal,gap,sharedGap:r.member?parent.gap:null,trade:0,lots:0,children:[],path:[...(parent.path||[]),x.name]}
    index.set(r.id,row)
    parent.children.push(row)
    if(x.children){
      categories.push(row)
      continue
    }
    const quoted=['stocks','bonds','metals','gold','custom'].includes(x.kind)&&x.manual==null&&x.price>0&&x.lot>0&&Number.isInteger(x.lots)
    row.unit=quoted?x.price*x.lot*100:0
    row.manualBudget=isDerivative(x.kind)||x.manual!=null||x.lot==null
    positions.push(row)
  }
  // Round the whole order, not individual lots (prices can have fractional kopecks).
  function order(row,limit){
    const target=Math.min(limit,Math.abs(row.gap))
    if(row.manualBudget)return target
    if(!row.unit)return 0
    const maxLots=row.gap<0?row.node.lots:Infinity
    const count=Math.min(maxLots,Math.floor((target+0.49999999)/row.unit))
    const cost=Math.round(count*row.unit)
    if(!cost)return 0
    row.lots=row.gap<0?-count:count
    return cost
  }
  // Compare whole orders in kopecks, including fractional exchange prices.
  // Priority is the price per security, not the cost of a whole lot.
  function compoundOrder(row,limit,sell){
    const dir=sell?-1:1
    const members=row.children.filter(r=>!r.locked&&(r.manualBudget||r.unit>0))
    members.sort((a,b)=>Number(a.manualBudget)-Number(b.manualBudget)||
      (a.manualBudget?0:dir*(a.node.price-b.node.price)))
    let left=Math.min(limit,Math.abs(row.gap)-Math.abs(row.trade))
    const initial=left
    for(const r of members){
      if(!left)break
      if(r.manualBudget){
        const cost=sell?Math.min(left,cents(r.amount)):left
        r.trade+=dir*cost
        left-=cost
        continue
      }
      const cap=left+Math.abs(r.trade)
      const count=Math.min(sell?r.node.lots:Infinity,Math.floor((cap+.49999999)/r.unit))
      const cost=Math.round(count*r.unit)
      if(cost<=Math.abs(r.trade))continue
      left-=cost-Math.abs(r.trade)
      r.trade=dir*cost
      r.lots=dir*count
    }
    return initial-left
  }
  for(const row of categories){
    if(row.node.compound&&allowSales&&!row.locked&&row.gap<0)compoundOrder(row,-row.gap,true)
  }
  for(const row of positions){
    if(!row.member&&!row.locked&&allowSales&&(row.unit||row.manualBudget)&&row.gap<0)row.trade=-order(row,-row.gap)||0
  }
  function aggregate(row){
    if(!row.children.length)return row.trade
    row.trade=row.children.reduce((s,c)=>s+aggregate(c),0)
    return row.trade
  }
  const available=budget-aggregate(root)
  function need(row){
    if(row.locked)return 0
    const deficit=Math.max(0,row.gap-row.trade)
    if(row.node.compound)return row.children.some(r=>!r.locked&&(r.unit||r.manualBudget))?deficit:0
    if(!row.children.length)return row.unit||row.manualBudget?deficit:0
    return Math.min(deficit,row.children.reduce((s,c)=>s+need(c),0))
  }
  // Start with proportional budgets. Reuse unspent fractions on affordable lots.
  function allocate(parent,limit){
    const entries=parent.children.map(row=>({row,need:need(row)}))
      .filter(e=>e.need>0).sort((a,b)=>b.need-a.need)
    const totalNeed=entries.reduce((s,e)=>s+e.need,0)
    let remaining=limit
    function buy(row,cap){
      if(cap<=0)return
      const spent=row.node.compound?compoundOrder(row,cap,false):row.children.length?allocate(row,cap):order(row,row.trade+cap)-row.trade
      if(spent<=0)return
      row.trade+=spent
      remaining-=spent
    }
    for(const entry of entries){
      const share=Math.round(limit*entry.need/totalNeed)
      entry.cap=Math.min(entry.need,remaining,share)
      const before=remaining
      buy(entry.row,entry.cap)
      entry.unused=entry.cap-(before-remaining)
    }
    for(const {row,unused} of entries){
      if(!remaining)break
      if(remaining>unused)buy(row,Math.min(remaining,need(row)))
    }
    return limit-remaining
  }
  const rest=available-allocate(root,available)
  const changes=port.values.map(()=>0)
  for(const r of positions){
    const i=({stocks:0,bonds:1,gold:2,metals:2,custom:3,futures:4,options:4})[r.node.kind]
    changes[i]+=r.trade/100
  }
  return {basis,positions,categories,changes,rest:rest/100}
}


// Both the overview and the order planner use the same path products.
// A stored lot valuation in legacy JSON may predate the most recent quote.
export function positionValue(node){
  if(node.kind==='stocks')return node.manual??node.price*node.lot*node.lots
  if(isDerivative(node.kind)||node.lot==null)return node.value
  return +(node.price*node.lot*node.lots).toFixed(6)
}
export function normalizePortfolioValues(root){
  for(const node of root.children){
    if(node.children)normalizePortfolioValues(node)
    else if(node.lot!=null&&!isDerivative(node.kind)&&node.kind!=='stocks')node.value=positionValue(node)
  }
}

function analyzePortfolio(root){
  const nodes=[], leaves=[], totals={stocks:0,bonds:0,gold:0,custom:0,derivatives:0}
  const weights={stocks:0,bonds:0,gold:0,custom:0,derivatives:0}
  const allocations=new Map(), warnings=[]
  let emptyTarget=false,exchangeMetals=0
  function visit(parent,path,share,inherited=false){
    let total=0
    const assigned=parent.compound?1:parent.children.reduce((s,item)=>s+item.weight,0)
    const group={path,compound:!!parent.compound,name:path?parent.name:'Портфель',assigned,delta:1-assigned}
    allocations.set(path,group)
    if(Math.abs(group.delta)>1e-7)warnings.push(group)
    if(!parent.children.length && share>0)emptyTarget=true
    const children=parent.children.map((node,index)=>{
      const id=path?path+'.'+index:String(index)
      const target=parent.compound?null:share*node.weight
      const record={id,node,target,member:!!parent.compound,inherited,locked:inherited||node.locked===true,parent:path,depth:id.split('.').length-1}
      nodes.push(record)
      if(node.children){
        record.amount=visit(node,id,target,record.locked)
      }else{
        const kind=isDerivative(node.kind)?'derivatives':node.kind==='metals'?'gold':node.kind
        record.amount=positionValue(node)
        if(node.kind==='metals')exchangeMetals+=record.amount
        totals[kind]+=record.amount
        weights[kind]+=target
        leaves.push(record)
      }
      total+=record.amount
      return record
    })
    for(const child of children)child.actual=child.amount/total
    return total
  }
  const total=visit(root,'',1)
  const p={...root,gold:totals.gold,weights:[weights.stocks,weights.bonds,weights.gold]}
  const values=[totals.stocks,totals.bonds,totals.gold]
  if(leaves.some(r=>r.node.kind==='custom'||isDerivative(r.node.kind))){
    p.weights.push(weights.custom)
    values.push(totals.custom)
  }
  if(leaves.some(r=>isDerivative(r.node.kind))){
    p.weights.push(weights.derivatives)
    values.push(totals.derivatives)
  }
  return {p,nodes,leaves,total,exchangeMetals,emptyTarget,allocations,warnings,stocks:totals.stocks,bonds:totals.bonds,
    values}
}


function isDerivative(kind){return kind==='futures'||kind==='options'}
function contractResult(x){return (x.price-x.entry)*x.lots*x.stepPrice/x.step}

export { analyzePortfolio, contractResult, isDerivative, recommend }

// Compare both states to the same fully invested portfolio. Unallocated
// cash contributes to the shortfall, while a compound has only one target.
export function allocationTargets(plan){
  return plan.positions.filter(r=>!r.member).concat(plan.categories.filter(r=>r.node.compound))
}
export function allocationFit(plan){
  const targets=allocationTargets(plan)
  function fit(after){
    if(!plan.basis)return null
    const deficit=targets.reduce((sum,r)=>sum+Math.max(0,
      plan.basis*r.target-r.amount-(after?r.trade/100:0)),0)
    return Math.max(0,Math.min(1,1-deficit/plan.basis))
  }
  return {before:fit(false),after:fit(true)}
}
