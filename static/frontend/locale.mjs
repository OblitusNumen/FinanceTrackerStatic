import {english} from './english.mjs'
import {ui} from './state.mjs'

const cyrillic=/[а-яё]/i
const keys=[...english.keys()].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))
const phrases=new RegExp('(?<![а-яёА-ЯЁ])(?:'+keys.join('|')+')(?![а-яёА-ЯЁ])','gu')
export function translate(text){
  if(ui.language!=='en'||!cyrillic.test(text))return text
  if(english.has(text))return english.get(text)
  return text.replace(phrases,key=>english.get(key))
}

// Translate display nodes, never serialized data, editable text or option values.
const skip='textarea,datalist,script,style,[contenteditable=true],[translate=no],#language,#items select,#chooseSet option:not([value=""]),.tradeName,.tradeName+small,.purchaseList li span,#expenseList label span,.purchaseSummary strong,select[name=category] option:not([disabled]),[data-operation-filter=category] option:not([value=""]),[data-operation-filter=bank] option:not([value=""])'
const attrs=['title','aria-label','placeholder','data-label','data-vhint']
function localizeNode(node){
  if(node.nodeType===3){
    const parent=node.parentElement
    if(!parent||!cyrillic.test(node.data)||parent.closest(skip)||parent.matches('.goalName'))return
    const text=translate(node.data)
    if(text===node.data)return
    if(parent.tagName==='OPTION'&&!parent.hasAttribute('value'))parent.value=parent.value
    node.data=text
    return
  }
  if(node.nodeType!==1)return
  for(const name of attrs){
    const value=node.getAttribute(name)
    if(value&&cyrillic.test(value))node.setAttribute(name,translate(value))
  }
  if(node.matches(skip))return
  for(const child of node.childNodes)localizeNode(child)
}
let observer
export function localizePage(){
  observer?.disconnect()
  document.querySelector('aside header').lastChild.textContent=translate('Финансы')
  document.querySelector('aside>small').firstChild.textContent=translate('Локальные данные')
  if(ui.language!=='en')return
  localizeNode(document.querySelector('nav'))
  localizeNode(document.querySelector('main'))
  // Lazy page rows, dialogs and chart controls are rendered after initial mount.
  observer??=new MutationObserver(records=>{
    for(const record of records)for(const child of record.addedNodes)if(child.isConnected)localizeNode(child)
  })
  observer.observe(document.body,{subtree:true,childList:true})
}
