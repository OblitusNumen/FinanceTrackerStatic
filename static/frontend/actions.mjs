import { dataset, ui } from './state.mjs'
import { storage } from './storage/api.mjs'
import { captureListPosition } from './components/scroll.mjs'
import { portfolio } from './domain/portfolio.mjs'
import { expanded, treeNode } from './tree.mjs'
import { render } from './render.mjs'
import { toast } from './components/feedback.mjs'

async function save(next,message='Сохранено',options){
  dataset.version=await storage.save(next,dataset.version,options)
  const restore=captureListPosition()
  if(dataset.data.portfolio!==next.portfolio&&ui.page!==8){
    for(const r of portfolio().nodes){
      if(r.node.children&&expanded.has(r.node))expanded.add(treeNode(next.portfolio,r.id))
    }
  }
  dataset.data=next
  render()
  restore()
  toast(message)
}

export { save }
