// Edits replace the operations array. Weak keys let old datasets be collected.
const bySource=new WeakMap()
export function operationIndex(operations){
  const cached=bySource.get(operations)
  if(cached?.length===operations.length)return cached
  const months=new Map()
  for(const op of operations){
    const key=op.date.slice(0,7)
    if(!months.has(key))months.set(key,[])
    months.get(key).push(op)
  }
  const index={length:operations.length,months}
  bySource.set(operations,index)
  return index
}

export function between(operations,start,end){
  const {months}=operationIndex(operations)
  const first=start.slice(0,7),last=end.slice(0,7)
  // Retain original ordering when imported data interleaves months.
  if(first!==last)return operations.filter(op=>op.date>=start&&op.date<=end)
  return (months.get(first)??[]).filter(op=>op.date>=start&&op.date<=end)
}
