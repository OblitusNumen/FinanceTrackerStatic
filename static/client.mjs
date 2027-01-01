import {normalizeLegacy,validate} from './validate.mjs'
import {ui} from './frontend/state.mjs'
import {reconcileCapital} from './frontend/domain/capital.mjs'

const t=(ru,en)=>ui.language==='en'?en:ru
let db
function openStore(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('finance:'+new URL('./',location.href).pathname,1)
    req.onupgradeneeded=()=>req.result.createObjectStore('datasets')
    req.onerror=()=>reject(Error(t('Разрешите хранение данных сайта в браузере.','Allow site storage in your browser.')))
    req.onsuccess=()=>resolve(req.result)
  })
}
function read(key){
  return new Promise((resolve,reject)=>{
    const req=db.transaction('datasets').objectStore('datasets').get(key)
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
}
async function save(input,version,{replace=false}={}){
  const data=validate(structuredClone(input))
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('datasets','readwrite')
    const store=tx.objectStore('datasets'),req=store.get('current')
    let conflict=false
    const next=(version??0)+1
    req.onsuccess=()=>{
      const old=req.result
      if(old?.version!==version){conflict=true;tx.abort();return}
      if(old&&replace)store.put(old,'previous')
      store.put({data,version:next},'current')
    }
    tx.oncomplete=()=>resolve(next)
    tx.onabort=()=>reject(Error(conflict?t('В другой вкладке данные изменились. Обновите страницу.','Data changed in another tab. Reload the page.'):
      t('Не удалось сохранить данные. Проверьте свободное место в браузере.','Save failed. Check browser storage.')))
  })
}
async function importFile(file){
  const data=validate(normalizeLegacy(JSON.parse((await file.text()).replace(/^\uFEFF/,''))))
  const dates=Object.keys(data.capital).sort()
  for(const [date,formula] of Object.entries(data.revaluationChecks??{}))
    reconcileCapital(formula,{row:data.capital[date],revaluation:0},{row:data.capital[dates[dates.indexOf(date)-1]]??{}})
  return data
}
async function initial(choice,file){
  if(file)return importFile(file)
  const demo=await (await fetch('./demo.json')).json()
  if(choice==='demo')return validate(demo)
  return {schemaVersion:1,categories:demo.categories,mapping:demo.mapping,operations:[],plans:{},capital:{},
    funds:{rate:30,pause:14,goals:[]},portfolio:{target:0,deposit:0,children:[]}}
}
const choices=()=>`<button data-start="empty">${t('Начать с нуля','Start fresh')}</button>
  <button class="light" data-start="demo">${t('Открыть пример','Try demo')}</button>`
function welcome(){
  const view=document.querySelector('#view')
  view.innerHTML=`<section class="welcome"><small>FINANCE TRACKER</small>
    <h2>${t('Ваши финансы в этом браузере','Your finances in this browser')}</h2>
    <p>${t('Начните с чистого листа, изучите пример или перенесите свои данные из JSON.','Start fresh, explore a demo or import your JSON file.')}</p>
    <div class="row">${choices()}<button class="light" id="startImport">${t('Загрузить JSON','Import JSON')}</button>
    <input type="file" accept=".json,application/json" hidden></div>
    <p>${notice()}</p><div role="alert"></div></section>`
  return new Promise(resolve=>{
    const box=view.querySelector('section'),input=box.querySelector('input')
    async function start(choice,file){
      const buttons=box.querySelectorAll('button')
      buttons.forEach(b=>b.disabled=true)
      try{
        const data=await initial(choice,file)
        const version=await save(data)
        resolve({data,version})
      }catch(e){box.querySelector('[role=alert]').textContent=e.message}
      finally{buttons.forEach(b=>b.disabled=false);input.value=''}
    }
    input.onchange=()=>{if(input.files.length)start(null,input.files[0])}
    box.onclick=e=>{
      if(e.target.id==='startImport')input.click()
      if(e.target.dataset.start)start(e.target.dataset.start)
    }
  })
}
const notice=()=>t('Данные хранятся только в этом браузере. Очистка данных сайта удалит их. Регулярно скачивайте JSON в разделе «Данные».','Data stays in this browser. Clearing site storage deletes it. Export JSON regularly from Data.')
function tools(){
  return `<section class="localTools"><p>${notice()}</p><div class="row">${choices()}
    <button class="light" data-start="previous">${t('Скачать копию до замены','Download pre-replacement backup')}</button></div></section>`
}
async function load(){
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn)
  db=await openStore()
  return await read('current')??welcome()
}
async function choose(action,replace){
  if(action!=='previous')return replace(await initial(action),'')
  const old=await read('previous')
  if(!old)throw Error(t('Набор данных ещё не заменяли.','No previous dataset.'))
  storage.download(old.data,'backup')
}
export const storage={load,save,tools,choose,importFile,
  download(data,date){
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
    link.download='finance-'+date+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
}
