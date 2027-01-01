import { dataset, ui } from './state.mjs'
import { storage } from './storage/api.mjs'
import { $ } from './components/format.mjs'
import { toast } from './components/feedback.mjs'

let drawTree,updateMetrics
export function bindTreeView(draw,update){
  drawTree=draw
  updateMetrics=update
}
let savingTree=false, treeRevision=0, treeSaved=0

// A collapsed branch hides all descendants, preserving their expansion state.
const expanded=new WeakSet()
const folded={has:node=>!expanded.has(node),add:node=>expanded.delete(node),delete:node=>expanded.add(node)}
const historyTree=[]
const treeNode=(root,path)=>path===''?root:path.split('.').reduce((n,i)=>n.children[Number(i)],root)
const parentPath=path=>path.split('.').slice(0,-1).join('.')
const treeList=(root,path)=>treeNode(root,path).children
const treeDirty=()=>treeSaved!==treeRevision
let calcTimer
export function setRebalance(deposit,allowSales){
  const p=dataset.data.portfolio
  if(p.deposit!==deposit||(p.allowSales===true)!==allowSales){
    Object.assign(p,{deposit,allowSales})
    treeRevision++
    clearTimeout(calcTimer)
    calcTimer=setTimeout(persistTree,300)
  }
  statusTree()
}
function statusTree(){
  const state=$('calcState')
  if(state&&$('calc')?.elements.cash.validity.valid){
    state.textContent=ui.saveError||(treeDirty()?'Сохраняем…':'Сохранено')
    state.classList.toggle('pending',!!ui.saveError||treeDirty())
    $('retryCalc').hidden=!ui.saveError
  }
  if(!$('treeStatus'))return
  $('treeStatus').textContent=ui.saveError|| (treeDirty()?'Сохраняем…':'Сохранено')
  $('treeStatus').className=ui.saveError?'neg':''
  const quoteStatus=$('quoteStatus')
  if(quoteStatus){
    quoteStatus.textContent=$('treeStatus').textContent
    quoteStatus.className=$('treeStatus').className
  }
  $('retryTree').hidden=!ui.saveError
  $('undoTree').disabled=!historyTree.length
}
async function persistTree(){
  clearTimeout(calcTimer)
  if(savingTree)return
  savingTree=true
  ui.saveError=''
  statusTree()
  try{
    while(treeDirty()){
      const revision=treeRevision
      dataset.version=await storage.save(dataset.data,dataset.version)
      treeSaved=revision
    }
  }catch(err){
    ui.saveError=err.message
    toast('Портфель не сохранён. '+ui.saveError)
  }finally{savingTree=false;statusTree()}
}
window.addEventListener('beforeunload',event=>{
  if(treeDirty()){event.preventDefault();event.returnValue=''}
})
function changeTree(change,redraw=true,remember=true){
  const root=dataset.data.portfolio
  const previous=structuredClone(root)
  change(root)
  if(remember){
    historyTree.push(previous)
    if(historyTree.length>40)historyTree.shift()
  }
  treeRevision++
  if(redraw)drawTree()
  else updateMetrics()
  persistTree()
}
export { changeTree, expanded, folded, historyTree, parentPath, persistTree, statusTree, treeDirty, treeList, treeNode }
