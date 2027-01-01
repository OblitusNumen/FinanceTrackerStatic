import {capitalCharts} from './capital-charts.mjs'
import { $, esc, num, reportChange, reportNumber, signedPercent } from '../components/format.mjs'
import { capitalGroups, capitalMetrics, reconcileCapital, capitalChanges, days, snapshots } from '../domain/capital.mjs'
import { icon } from '../components/icons.mjs'
import { toast } from '../components/feedback.mjs'
import { dataset } from '../state.mjs'
import { save } from '../actions.mjs'
import { action, newRow, quickAmount } from '../components/rows.mjs'
import { section } from '../components/layout.mjs'
import { reportDate, today } from '../domain/periods.mjs'
import { reportBlock, reportLine, reportMatrix } from '../components/reports.mjs'

function groupRow(g){
  return '<tr><td><input required aria-label="Группа" value="'+esc(g.name)+'"></td>'+
    capitalMetrics.map((title,i)=>'<td><select aria-label="'+title+'">'+['Вычесть','Пропустить','Прибавить'].map((v,j)=>'<option value="'+(j-1)+'" '+(g.rules[i]===j-1?'selected':'')+'>'+v+'</option>').join('')+'</select></td>').join('')+
    '<td><button type="button" class="danger" data-remove-group title="Удалить группу">'+icon('trash')+'</button></td></tr>'
}
function itemRow(name,index){
  return '<div class="row"><input aria-label="Статья" required data-old="'+esc(name)+'" value="'+esc(name)+'"><select aria-label="Группа статьи" data-initial="'+index+'"></select><button type="button" class="danger" data-remove-item title="Убрать статью">'+icon('trash')+'</button></div>'
}
function groupOptions(){
  const options=Array.from(document.querySelectorAll('#rules input'),(input,i)=>'<option value="'+i+'">'+esc(input.value||'Новая группа')+'</option>').join('')
  for(const select of document.querySelectorAll('#items select')){
    const value=select.dataset.initial??select.value
    delete select.dataset.initial
    select.innerHTML=options
    select.value=value
  }
}
function editCapital(){
  const groups=capitalGroups()
  $('groupPanel').innerHTML=`<form id="groupForm"><h2>Группы капитала</h2>
  <p>Правила применяются ко всем снимкам. Введите долги положительными суммами.</p>
  <div class="scroll"><table><thead><tr><th>Группа</th>${capitalMetrics.map(x=>'<th>'+x+'</th>').join('')}<th></th></tr></thead>
  <tbody id="rules">${groups.map(groupRow).join('')}</tbody></table></div>
  <button type="button" class="light" id="newGroup">${icon('plus')} Группа</button>
  <h2>Статьи снимка</h2><div id="items">${groups.map((g,i)=>g.items.map(k=>itemRow(k,i)).join('')).join('')}</div>
  <button type="button" class="light" id="newItem">${icon('plus')} Статья</button>
  <footer><button type="button" class="light" id="closeGroups">Отмена</button><button>Сохранить</button></footer></form>`
  groupOptions()
  $('rules').oninput=groupOptions
  $('groupForm').onclick=e=>{
    const btn=e.target.closest('button')
    if(!btn)return
    if(btn.id==='closeGroups'){$('groupPanel').innerHTML='';return}
    if(btn.id==='newGroup')$('rules').insertAdjacentHTML('beforeend',groupRow({name:'',rules:[1,1,0,0,0]}))
    if(btn.id==='newItem')$('items').insertAdjacentHTML('beforeend',itemRow('',0))
    if(btn.hasAttribute('data-remove-group')){
      const index=btn.closest('tr').sectionRowIndex
      const selects=[...$('items').querySelectorAll('select')]
      if($('rules').rows.length===1||selects.some(x=>+x.value===index))return toast('Оставьте хотя бы одну группу и перенесите её статьи перед удалением.')
      for(const x of selects)if(+x.value>index)x.value=+x.value-1
      btn.closest('tr').remove()
    }
    if(btn.hasAttribute('data-remove-item')){
      const key=btn.parentElement.querySelector('input').dataset.old
      if(key&&Object.values(dataset.data.capital).some(row=>row[key]))return toast('У статьи есть остатки в истории. Можно перенести её в группу с правилом «Пропустить».')
      btn.parentElement.remove()
    }
    groupOptions()
  }
  $('groupForm').onsubmit=async e=>{
    e.preventDefault()
    const next=structuredClone(dataset.data)
    next.capitalGroups=Array.from($('rules').rows,tr=>({name:tr.querySelector('input').value.trim(),rules:Array.from(tr.querySelectorAll('select'),s=>+s.value),items:[]}))
    const rename=new Map()
    for(const input of $('items').querySelectorAll('input')){
      const key=input.value.trim()
      next.capitalGroups[+input.nextElementSibling.value].items.push(key)
      if(input.dataset.old)rename.set(input.dataset.old,key)
    }
    const mortgage=next.capitalGroups.find(g=>g.items.includes('Ипотека'))
    if(mortgage&&(mortgage.items.length!==1||String(mortgage.rules)!=='-1,0,0,1,-1'))
      return toast('Ипотека должна быть в отдельной группе. Вычтите её из капитала и имущества, прибавьте к долгам, остальные показатели пропустите.')
    const names=next.capitalGroups.map(g=>g.name)
    const keys=next.capitalGroups.flatMap(g=>g.items)
    if(names.includes('')||new Set(names).size!==names.length)return toast('Укажите уникальные названия групп.')
    if(keys.some(k=>['','date','__proto__','constructor','prototype'].includes(k))||new Set(keys).size!==keys.length)
      return toast('Название статьи пустое, повторяется или зарезервировано.')
    for(const [day,formula] of Object.entries(next.revaluationChecks??{})){
      next.revaluationChecks[day]=formula.replace(/\[(now|prev):((?:[^\]]|\]\])+)\]/g,(ref,period,raw)=>{
        const name=rename.get(raw.replaceAll(']]',']'))
        return name?'['+period+':'+name.replaceAll(']',']]')+']':ref
      })
    }
    for(const [date,row] of Object.entries(next.capital)){
      next.capital[date]=Object.fromEntries(Object.entries(row).filter(([k])=>rename.has(k)).map(([k,v])=>[rename.get(k),v]))
    }
    try{await save(next)}catch(err){toast(err.message)}
  }
}
function checkCell(current,previous){
  if(!previous)return '—'
  const check=current.check
  let label='Ввести формулу',tone='',hint=label
  if(check){
    label=check.error?'Ошибка формулы':check.delta===0?'Сошлось':(check.delta>0?'+':'')+num(check.delta)
    hint=check.error||check.reason
    tone=check.delta===0?'matched':'unmatched'
  }
  return `<button type="button" class="checkCell ${tone}" data-check-date="${current.date}" title="${esc(hint)}" aria-label="${esc(label+' · '+hint)}">${icon(tone? tone==='matched'?'check':'warn':'edit')} ${label}</button>`
}

export function editRevaluation(button){
  const date=button.dataset.checkDate
  const rows=capitalChanges(snapshots(),dataset.data.operations)
  const i=rows.findIndex(x=>x.date===date),current=rows[i],previous=rows[i-1]
  const panel=$('checkEditor')
  if(panel.childElementCount&&panel.dataset.date!==date&&panel.querySelector('textarea').value!==panel.querySelector('textarea').defaultValue){
    if(!confirm('Отменить изменения формулы?'))return
  }
  if(panel.childElementCount&&panel.dataset.date===date)return panel.querySelector('textarea').focus()
  panel.dataset.date=date
  panel.innerHTML=`<form class="checkForm">
    <strong>Сверка переоценки · ${reportDate(previous.date)} — ${reportDate(date)}</strong>
    <p>Остаток на конец − остаток на начало − (пополнения − выводы + дивиденды + купоны − налоги − комиссии + кешбэк).</p>
    <label>Формула по отчётам<textarea spellcheck="false" maxlength="1000" rows="2" placeholder="=115000-100000-(12000-500+300-40-60+20)">${esc(dataset.data.revaluationChecks?.[date])}</textarea></label>
    <small>Сложите результаты по всем счетам. Дробная часть отделяется точкой. Пустое поле удаляет сверку.</small>
    <div class="row"><span>Переоценка <b>${num(current.revaluation)} ₽</b></span><output aria-live="polite"></output>
    <button>Сохранить</button><button type="button" class="light">Отмена</button></div>
  </form>`
  const form=panel.firstElementChild,input=form.querySelector('textarea'),output=form.querySelector('output'),submit=form.querySelector('button')
  const close=()=>{panel.replaceChildren();button.focus()}
  form.querySelector('.light').onclick=close
  form.onkeydown=e=>{if(e.key==='Escape')close()}
  function preview(){
    submit.disabled=false
    try{
      const result=reconcileCapital(input.value,current,previous)
      output.innerHTML=result?`<span>По отчётам <b>${num(result.explained)} ₽</b></span><strong class="${result.delta?'unmatched':'matched'}">${icon(result.delta?'warn':'check')} ${result.delta?result.reason+' · '+(result.delta>0?'+':'')+num(result.delta)+' ₽':'Сошлось · 0 ₽'}</strong>`:''
    }catch(error){
      submit.disabled=true
      output.textContent=error.message
    }
  }
  input.oninput=preview
  form.onsubmit=async e=>{
    e.preventDefault()
    preview()
    if(submit.disabled)return
    const checks={...dataset.data.revaluationChecks}
    if(input.value.trim())checks[date]=input.value.trim()
    else delete checks[date]
    submit.disabled=true
    try{await save({...dataset.data,revaluationChecks:checks})}
    catch(error){toast(error.message);submit.disabled=false}
  }
  preview()
  input.focus({preventScroll:true})
  panel.scrollIntoView({block:'nearest'})
}

function capital(){
  const tools='<div class="capitalTools">'+newRow('capital','Снимок капитала')+'<button id="manageGroups" class="light">Настроить группы</button>'
  const forms='<div id="groupPanel"></div><form hidden id="snapshotForm"><div class="row"><label>Дата снимка<input required name="date" type="date"></label><button>Добавить снимок</button><button type="button" class="light" id="cancelSnapshot">Отмена</button></div></form>'
  const rows=capitalChanges(snapshots(),dataset.data.operations)
  if(!rows.length)return section('Исходные данные',tools+'</div>'+forms+'<p>Добавьте первый снимок остатков на начало дня.</p>')
  rows.forEach((current,i)=>{
    const formula=dataset.data.revaluationChecks?.[current.date]
    if(!i||!formula)return
    try{current.check=reconcileCapital(formula,current,rows[i-1])}
    catch(error){current.check={error:error.message}}
  })
  const annual=(x,y,key)=>days(x,y)>0&&x[key]>0?signedPercent((y[key]/x[key])**(365/days(x,y))-1):'—'
  const focus=rows.filter(x=>x.date<=today).at(-1)??rows[0]
  const cols=rows.slice().reverse()
  const heads=cols.map(x=>`<span data-snapshot="${x.date}">${reportDate(x.date)}</span><small>${x.date>today?'Будущий':x===focus?'Последний факт':'Снимок'}</small>`)
  const editableHeads=heads.map((head,i)=>head+action('capital',cols[i].date))
  const line=(name,fn,style='',fmt=reportNumber)=>reportLine(name,cols.map(x=>fmt(fn(x))),style)
  const totals='<tbody>'+line('Финансовый капитал',x=>x.financial,'grand')+
    line('Свободные средства',x=>x.liquid,'mint key')+
    line('Всего долгов',x=>x.debts,'sand key')+
    line('Имущество за вычетом ипотеки',x=>x.property,'muted')+
    line('Общий капитал',x=>x.total,'blue key')+'</tbody>'
  const changes=reportBlock('snapshotDelta','Прирост с прошлого снимка',cols.map(x=>reportChange(x.diff)),
    line('Изменение',x=>x.rate,'component',signedPercent)+
    line('Операционный поток',x=>x.net,'component',reportChange)+
    line('Поток от капитала',x=>x.capitalFlow,'component',reportChange)+
    line('Переоценка',x=>x.revaluation,'component',reportChange)+
    line('Накопленная переоценка',x=>x.cumulative,'key',reportChange),'blue',true)
  const monthly=reportBlock('monthlyDelta','Прирост в среднем за месяц',cols.map(x=>reportChange(x.diff/x.months)),
    line('Операционный поток за месяц',x=>x.net/x.months,'component',reportChange)+
    line('Поток от капитала за месяц',x=>x.capitalFlow/x.months,'component',reportChange)+
    line('Переоценка за месяц',x=>x.revaluation/x.months,'component',reportChange)+
    line('Изменение за месяц',x=>(1+x.rate)**(1/x.months)-1,'component',signedPercent),'muted')
  const daily=reportBlock('dailyDelta','Прирост в день',cols.map(x=>reportChange(x.diff/x.d)),
    line('Операционный поток в день',x=>x.net/x.d,'component',reportChange)+
    line('Поток от капитала в день',x=>x.capitalFlow/x.d,'component',reportChange)+
    line('Переоценка в день',x=>x.revaluation/x.d,'component',reportChange)+
    line('Изменение за день',x=>x.dailyRate,'component',signedPercent),'muted')
  const groups=capitalGroups().map((g,i)=>reportBlock('assets'+i,g.name,cols.map(x=>num(x.amounts[i])),
    g.items.map(k=>reportLine(icon('edit')+esc(k),cols.map(x=>{
      const v=Object.hasOwn(x.row,k)?x.row[k]:0
      return quickAmount('capital',k,x.date,v,num(v),k+' · '+reportDate(x.date))
    }),'component capitalInput')).join(''),
    g.rules[0]<0?'sand':'mint',true)).join('')
  const rates=['total','financial'].map((key,i)=>reportBlock('annual'+i,'Годовой темп · '+(i?'финансовый':'общий'),
    cols.map(x=>annual(rows[0],x,key)),rows.slice(0,-1).map(from=>
      reportLine('С '+reportDate(from.date),cols.map(x=>annual(from,x,key)),'component')).join(''),'muted')).join('')
  const controls=tools+'<button class="light" data-fold-report></button></div>'
  const checks=rows.length>1?'<tbody>'+reportLine(icon('edit')+'Сверка переоценки',cols.map((x,i)=>checkCell(x,cols[i+1])),'capitalInput key')+'</tbody>':''
  const help=checks?`<div class="checkHelp"><span>${icon('check')} Переоценка совпадает с отчётами.</span><span>${icon('warn')} Плюс — возможны неучтённые доходы, минус — неучтённые расходы.</span></div><div id="checkEditor"></div>`:''
  const editor='<small class="capitalHelp">Снимки на начало дня. Нажмите сумму, чтобы изменить её, или карандаш рядом с датой, чтобы изменить дату.</small>'+forms+help
  return capitalCharts(rows,focus)+
    reportMatrix('Расчётные показатели',heads,totals+changes+monthly+daily+rates)+
    '<p>Среднемесячные суммы рассчитаны между соседними снимками с учётом долей календарных месяцев. Накопленная переоценка отсчитывается от первого снимка. Свободные средства — ликвидный остаток на дату снимка с учётом кредитки. Годовой темп в заголовках групп рассчитан от первого снимка.</p>'+
    reportMatrix('Исходные данные',editableHeads,checks+groups,controls,'Статья, ₽',editor)
}

export { capital, editCapital }
