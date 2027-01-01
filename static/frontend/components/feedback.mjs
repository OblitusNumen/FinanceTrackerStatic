import { $ } from './format.mjs'

let timer
function toast(s){
  $('toast').textContent=s
  $('toast').hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>$('toast').hidden=true,6000)
}

export { toast }
