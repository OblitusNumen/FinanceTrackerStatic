import {ui,today} from '../state.mjs'
import {monthLabel,reportDate,shift} from '../domain/periods.mjs'
import {icon} from './icons.mjs'

const selector='input[type=date],input[type=month]'
const t=(ru,en)=>ui.language==='en'?en:ru
const pad=n=>String(n).padStart(2,'0')
const shortMonth=key=>new Date(key+'-01T12:00').toLocaleString(ui.language,{month:'short'})
const arrow=(n,label)=>`<button type="button" class="light" data-step="${n}" aria-label="${label}">${icon('right')}</button>`
function sync(field){
  if(!field.value){delete field.dataset.displayDate;return}
  field.dataset.displayDate=field.type==='month'?monthLabel(field.value):reportDate(field.value)
}
function commit(field,value){
  if(value===field.value)return
  field.value=value
  sync(field)
  for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}))
}
function openCalendar(field){
  const monthOnly=field.type==='month'
  const current=monthOnly?today.slice(0,7):today
  let month=(field.value||current).slice(0,7),months=monthOnly
  const picker=document.createElement('dialog')
  picker.className='datePicker'
  picker.setAttribute('aria-label',t('Выбор даты','Choose date'))
  const allowed=v=>v===''||(!field.min||v>=field.min)&&(!field.max||v<=field.max)
  const choice=(value,label)=>`<button type="button" data-value="${value}" ${allowed(value)?'':'disabled'} aria-pressed="${field.value===value}" class="${value===current?'current':''}">${label}</button>`
  function draw(){
    const year=month.slice(0,4)
    const head=`<div class="dateHead">${arrow(-1,t('Назад','Previous'))}
      <button type="button" data-months ${monthOnly?'disabled':''}>${months?year:monthLabel(month)}</button>
      ${arrow(1,t('Вперёд','Next'))}</div>`
    let cells=''
    if(months){
      for(let i=1;i<=12;i++){
        const key=year+'-'+pad(i)
        cells+=monthOnly?choice(key,shortMonth(key)):`<button type="button" data-month="${key}">${shortMonth(key)}</button>`
      }
    }else{
      const first=new Date(month+'-01T12:00')
      const count=new Date(+year,first.getMonth()+1,0).getDate()
      cells=t('Пн Вт Ср Чт Пт Сб Вс','Mo Tu We Th Fr Sa Su').split(' ').map(s=>'<small>'+s+'</small>').join('')
      cells+='<i></i>'.repeat((first.getDay()+6)%7)
      for(let day=1;day<=count;day++)cells+=choice(month+'-'+pad(day),day)
    }
    const yesterday=new Date(Date.parse(today)-86400000).toISOString().slice(0,10)
    picker.innerHTML=head+`<div class="dateGrid ${months?'months':''}">${cells}</div>
      <div class="dateFoot">${monthOnly?choice(current,t('Этот месяц','This month')):choice(yesterday,t('Вчера','Yesterday'))+choice(today,t('Сегодня','Today'))}
      ${field.required||field.id==='month'?'':choice('',t('Очистить','Clear'))}
      <button type="button" data-close>${t('Отмена','Cancel')}</button></div>`
  }
  function finish(value){
    picker.close()
    picker.remove()
    if(value!==undefined)commit(field,value)
  }
  picker.oncancel=e=>{e.preventDefault();finish()}
  picker.onclick=e=>{
    e.stopPropagation()
    const button=e.target.closest('button')
    if(!button){
      const r=picker.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)finish()
      return
    }
    const d=button.dataset
    if('close' in d)return finish()
    if('value' in d)return finish(d.value)
    if(d.step){
      const next=shift(month,Number(d.step)*(months?12:1))
      if(/^\d{4}-\d\d$/.test(next))month=next
    }else if(d.month){month=d.month;months=false}
    else if('months' in d)months=!months
    draw()
  }
  document.body.append(picker)
  draw()
  picker.showModal()
  picker.querySelector('.dateGrid [aria-pressed=true]:not(:disabled),.dateGrid .current:not(:disabled)')?.focus({preventScroll:true})
  const r=field.getBoundingClientRect(),width=picker.offsetWidth,height=picker.offsetHeight
  picker.style.left=Math.max(6,Math.min(innerWidth-width-8,r.left))+'px'
  picker.style.top=Math.max(6,Math.min(innerHeight-height-8,r.bottom+height+8<=innerHeight?r.bottom+5:r.top-height-5))+'px'
}
export function mountDates(){
  const m=document.getElementById('month')
  const bar=document.createElement('div')
  bar.className='monthBar'
  m.before(bar)
  bar.innerHTML=arrow(-1,t('Предыдущий месяц','Previous month'))+arrow(1,t('Следующий месяц','Next month'))
  bar.firstElementChild.after(m)
  bar.onclick=e=>{
    const button=e.target.closest('[data-step]')
    if(button)commit(m,shift(m.value||today.slice(0,7),Number(button.dataset.step)))
  }
  function update(){
    bar.firstElementChild.setAttribute('aria-label',t('Предыдущий месяц','Previous month'))
    bar.lastElementChild.setAttribute('aria-label',t('Следующий месяц','Next month'))
    if(bar.hidden!==m.hidden)bar.hidden=m.hidden
    document.querySelectorAll(selector).forEach(sync)
  }
  // Native fields keep their ISO form values, built-in validation and keyboard editing.
  const observer=new MutationObserver(records=>{
    for(const r of records){
      if(r.type==='attributes'||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches(selector)||n.querySelector(selector)))){
        update()
        break
      }
    }
  })
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','value','lang']})
  document.addEventListener('input',e=>{if(e.target.matches(selector))sync(e.target)})
  document.addEventListener('click',e=>{
    if(!e.target.matches(selector)||e.target.disabled||e.target.readOnly)return
    e.preventDefault()
    if(!document.querySelector('.datePicker'))openCalendar(e.target)
  })
  document.addEventListener('keydown',e=>{
    if(e.target.matches(selector)&&e.altKey&&e.key==='ArrowDown'){e.preventDefault();openCalendar(e.target)}
  })
  update()
}
