import {ui,today} from '../state.mjs'
import {parseDateInput,reportDate,shift} from '../domain/periods.mjs'
import {icon} from './icons.mjs'

const selector='input[type=date],input[type=month]'
const t=(ru,en)=>ui.language==='en'?en:ru
const pad=n=>String(n).padStart(2,'0')
const shortMonth=key=>new Date(key+'-01T12:00').toLocaleString(ui.language,{month:'short'})
function namedMonth(key){
  const name=new Date(key+'-01T12:00').toLocaleString(ui.language,{month:'long'})
  return name[0].toUpperCase()+name.slice(1)+' '+key.slice(0,4)
}
const arrow=(n,label)=>`<button type="button" class="light" data-step="${n}" aria-label="${label}">${icon('right')}</button>`
const editors=new WeakMap()
const monthField=field=>field.dataset.dateKind==='month'
function display(field){
  if(!field.value)return ''
  return reportDate(field.value)
}
function validate(field,input){
  const value=parseDateInput(input.value,monthField(field))
  const error=value===null?t('Проверьте дату','Check the date')+' · '+input.placeholder:
    value&&field.min&&value<field.min?t('Не раньше ','Not before ')+reportDate(field.min):
    value&&field.max&&value>field.max?t('Не позже ','Not after ')+reportDate(field.max):''
  input.setCustomValidity(error)
  return error?null:value
}
function sync(field,force=false){
  const input=editors.get(field)
  const month=monthField(field),iso=ui.dateFormat==='iso'
  input.placeholder=iso?(month?'YYYY-MM':'YYYY-MM-DD'):
    month?t('ММ.ГГГГ','MM.YYYY'):t('ДД.ММ.ГГГГ','DD.MM.YYYY')
  const value=display(field)
  if(month){
    const label=field.parentElement
    label.dataset.monthLabel=field.value?namedMonth(field.value):''
    input.setAttribute('aria-label',field.getAttribute('aria-label')||field.closest('label')?.textContent.trim()||t('Месяц','Month'))
    label.querySelector('button').setAttribute('aria-label',t('Открыть календарь','Open calendar'))
  }
  if(force||input.dataset.synced!==value){
    input.dataset.synced=value
    input.value=value
  }
  validate(field,input)
}
function commit(field,value){
  const changed=field.value!==value
  field.value=value
  if(editors.has(field))sync(field,true)
  if(changed)for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}))
}
export function attachDate(field){
  if(ui.dateFormat==='system'){
    if(editors.has(field)){
      const wrapper=field.parentElement
      field.type=field.dataset.dateKind
      delete field.dataset.dateKind
      editors.delete(field)
      wrapper.replaceWith(field)
    }
    return field
  }
  if(editors.has(field)){
    sync(field,true)
    return editors.get(field)
  }
  const focused=document.activeElement===field
  const wrapper=document.createElement('span')
  wrapper.className='dateControl'
  const input=document.createElement('input')
  input.type='text'
  input.autocomplete='off'
  input.spellcheck=false
  input.required=field.required||field.id==='month'
  input.disabled=field.disabled
  input.readOnly=field.readOnly
  input.setAttribute('aria-label',field.getAttribute('aria-label')||field.closest('label')?.textContent.trim()||t('Месяц','Month'))
  const button=document.createElement('button')
  button.type='button'
  button.disabled=field.disabled||field.readOnly
  button.setAttribute('aria-label',t('Открыть календарь','Open calendar'))
  button.innerHTML=icon('calendar')
  field.dataset.dateKind=field.getAttribute('type')
  field.type='hidden'
  field.before(wrapper)
  wrapper.append(field,input,button)
  editors.set(field,input)
  sync(field,true)
  if(focused)input.focus()
  button.onclick=e=>{
    e.preventDefault()
    if(!document.querySelector('.datePicker'))openCalendar(field)
  }
  input.addEventListener('keydown',e=>{
    if(e.altKey&&e.key==='ArrowDown'){e.preventDefault();button.click()}
    if(e.key==='Enter'&&!input.form){
      e.preventDefault()
      if(input.reportValidity())input.blur()
    }
    if(e.key==='Escape'&&!input.form){sync(field,true);input.blur()}
  })
  input.oninput=()=>{
    const value=validate(field,input)
    if(value===null||field.id==='month'||field.value===value)return
    field.value=value
    // Preserve the draft (and caret) until blur, including alternate separators.
    input.dataset.synced=display(field)
    field.dispatchEvent(new Event('input',{bubbles:true}))
  }
  input.onchange=()=>{
    const value=validate(field,input)
    if(value===null||(!value&&input.required))return
    if(field.id==='month')commit(field,value)
    else{
      sync(field,true)
      field.dispatchEvent(new Event('change',{bubbles:true}))
    }
  }
  return input
}
function openCalendar(field){
  const monthOnly=monthField(field)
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
      <button type="button" data-months ${monthOnly?'disabled':''}>${months?year:namedMonth(month)}</button>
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
    if(monthOnly)field.parentElement.querySelector('button').focus({preventScroll:true})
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
  const r=editors.get(field).getBoundingClientRect(),width=picker.offsetWidth,height=picker.offsetHeight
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
    if(ui.dateFormat==='system'){
      if(editors.has(m))attachDate(m)
      return
    }
    document.querySelectorAll(selector).forEach(field=>attachDate(field))
    document.querySelectorAll('input[data-date-kind]').forEach(field=>sync(field))
  }
  const observer=new MutationObserver(records=>{
    if(records.some(r=>r.type==='attributes'||[...r.addedNodes].some(n=>
      n.nodeType===1&&(n.matches(selector)||n.querySelector(selector)))))update()
  })
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','value','min','max','lang']})
  update()
}
