import { sum } from '../domain/common.mjs'

// Linear least squares on log(capital), using elapsed time between snapshots.
function exponentialFit(points){
  if(points.length<2||points.some(p=>p.value<=0))return null
  const mx=sum(points,p=>p.x)/points.length
  const my=sum(points,p=>Math.log(p.value))/points.length
  const variance=sum(points,p=>(p.x-mx)**2)
  if(!variance)return null
  const slope=sum(points,p=>(p.x-mx)*(Math.log(p.value)-my))/variance
  return x=>Math.exp(my+slope*(x-mx))
}
function linearFit(points){
  if(points.length<2)return null
  const mx=sum(points,p=>p.x)/points.length,my=sum(points,p=>p.value)/points.length
  const variance=sum(points,p=>(p.x-mx)**2)
  if(!variance)return null
  const slope=sum(points,p=>(p.x-mx)*(p.value-my))/variance
  return x=>my+slope*(x-mx)
}

export { exponentialFit, linearFit }
