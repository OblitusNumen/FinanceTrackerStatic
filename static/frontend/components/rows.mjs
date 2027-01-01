import {attachDate} from './calendar.mjs'
import { icon } from './icons.mjs'
import { $, esc, num, operationDate, rub } from './format.mjs'
import { changeTree, folded, treeList, treeNode } from '../tree.mjs'
import { dataset, ui } from '../state.mjs'
import { monthLabel, reportDate, today } from '../domain/periods.mjs'
import { types } from '../domain/cashflow.mjs'
import { analyzePortfolio, isDerivative } from '../domain/rebalance.mjs'
import { bondCurrency, catalogs, numPrice, quotePaths, quoteSource } from './quotes.mjs'
import { value } from '../domain/portfolio.mjs'
import { request } from '../storage/api.mjs'
import { fundsFor } from '../domain/funds.mjs'
import { finishGoal, reopenGoal } from '../domain/goals.mjs'
import { save } from '../actions.mjs'
import { toast } from './feedback.mjs'

const modal = document.getElementById('modal')
const captions = {
  transfers:'Перевод', operations:'Операция', custom:'Актив', stocks:'Акция или фонд', bonds:'Облигация или группа', metals:'Драгоценные металлы', futures:'Фьючерс', options:'Опцион',
  goals:'Цель', plans:'Статья бюджета', capital:'Снимок капитала',
  settings:'Структура портфеля', categories:'Категория операции', mapping:'Связь категории со статьёй бюджета'
}
const newRow=(kind,text)=>`<button data-edit="${kind}">${icon('plus')} ${text}</button>`
const action=(kind,id,remove=true)=>`<span class="actions">
  <button type="button" class="light" data-edit="${kind}" data-id="${esc(id)}" aria-label="${kind==='capital'?'Изменить дату':'Изменить'}" title="${kind==='capital'?'Изменить дату':'Изменить'}"><svg viewBox="0 0 24 24"><path d="M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4"/></svg></button>
  ${remove?`<button type="button" class="danger" data-delete="${kind}" data-id="${esc(id)}" aria-label="Удалить" title="Удалить"><svg viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg></button>`:''}</span>`
const isAsset=k=>k==='custom'||Object.hasOwn(quotePaths,k)
const isSnapshot=k=>k==='capital'
function collection(d,k){
  if(isAsset(k))return treeList(d.portfolio,ui.editing.path)
  if(k==='transfers')return d.transfers??=[]
  if(k==='goals')return d.funds.goals
  if(k==='plans')return d.plans[ui.m]??={}
  return d[k]
}
function field(key,label,v='',type='text',attrs='required'){
  return `<label>${esc(label)}<input name="${esc(key)}" type="${type}" value="${esc(v)}" ${attrs}></label>`
}
const numberField=(key,label,v=0,attrs='min="0"')=>field(key,label,v,'number','required step="any" '+attrs)
const optionField=(key,label,values,current)=>`<label>${label}<select name="${key}">${values.map(v=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`
const listField=(key,label,v,options)=>field(key,label,v,'text','required list="choices"')+
  '<datalist id="choices">'+[...new Set(options)].map(v=>'<option>'+esc(v)+'</option>').join('')+'</datalist>'

export function operationCategories(type,selected=''){
  const names=new Map()
  for(const [name,kind] of dataset.data.categories){
    if(!name)continue
    const matches=kind===type||(type===types[2]&&kind===types[1])
    names.set(name,!!names.get(name)||matches)
  }
  if(selected&&!names.has(selected))names.set(selected,false)
  const options=[...names].sort(([a,x],[b,y])=>Number(y)-Number(x)||a.localeCompare(b,'ru'))
  return '<option value="" disabled'+(!selected?' selected':'')+'>Выберите категорию</option>'+
    options.map(([name,match])=>`<option value="${esc(name)}"${match?'':' class="otherCategory"'}${name===selected?' selected':''}>${esc(name)}</option>`).join('')
}
modal.addEventListener('change',e=>{
  if(ui.editing?.kind!=='operations'||e.target.name!=='type')return
  const category=e.target.form.elements.category
  category.innerHTML=operationCategories(e.target.value,category.value)
})

const transferDirections=['На вклад или в инвестиции','Обратно на счёт или карту']
function formFields(k,id,x){
  if(k==='transfers')return field('date','Дата',x.date||today,'date')+
    optionField('direction','Направление',transferDirections,transferDirections[x.amount>0?1:0])+
    numberField('amount','Сумма, ₽',Math.abs(x.amount)||'','min="0.01"')+
    field('note','Комментарий',x.note,'text','placeholder="Банк, вклад или брокер"')+
    '<small style="grid-column:1/-1">При закрытии вклада укажите всю сумму, поступившую на счёт, включая проценты.</small>'

  const money=(key,label)=>numberField(key,label,x[key]??0)
  const name=field('name','Название',x.name)
  if(k==='operations')return field('date','Дата',x.date||(today.startsWith(ui.m)?today:ui.m+'-01'),'date')+
    field('bank','Счёт',x.bank,'text','')+optionField('type','Тип операции',types,x.type||types[1])+
    numberField('amount','Сумма, ₽',x.amount??'','')+`<label>Категория<select name="category" required>${operationCategories(x.type||types[1],x.category)}</select></label>`+
    field('note','Комментарий',x.note,'text','')
  if(k==='goals')return name+money('price','Стоимость, ₽')+money('initial','Уже отложено, ₽')+
    money('monthly','Взнос в месяц, ₽')+optionField('priority','Важность',['Низкая','Обычная','Высокая'],x.priority||'Обычная')+field('start','Начало взносов',x.start||ui.m,'month')+field('added','Дата добавления',x.added||today,'date')
  if(k==='plans')return listField('key','Статья бюджета',id,Object.values(dataset.data.mapping))+numberField('amount','План на '+monthLabel(ui.m)+', ₽',typeof x==='number'?x:0)
  if(k==='mapping')return field('key','Категория расхода',id)+listField('item','Статья бюджета',id===undefined?'':x,Object.values(dataset.data.mapping))
  if(k==='categories')return field('category','Название',x[0])+optionField('type','Тип операции',types,x[1])

}
function assetFields(k,x,mode){
  const stock=k==='stocks', market=mode==='market'
  const manual=mode==='manual'
  const locked=market?'readonly':''
  const integer=(key,label,v,min,attrs='')=>field(key,label,v,'number',`required min="${min}" step="1" ${attrs}`)
  const list=treeList(dataset.data.portfolio,ui.editing.path)
  const shared=treeNode(dataset.data.portfolio,ui.editing.path).compound
  const weightField=shared?'':numberField('weight','Целевая доля в группе, %',x.weight!=null?+(x.weight*100).toFixed(10):list.length?0:100,'min="0" max="100"')
  if(isDerivative(k)){
    return '<div class="fields">'+field('name','Контракт',x.name)+field('ticker','Код MOEX',x.ticker,'text','required readonly')+
      field('lots','Контракты (+ лонг, − шорт)',x.lots??1,'number','required step="1"')+
      numberField('entry','Цена входа, пт.',x.entry??x.price)+numberField('price','Котировка, пт.',x.price,'readonly')+
      numberField('value','Учитывать в портфеле, ₽',x.value??0)+
      weightField+
      '</div><p class="hint">Последний день торгов · '+esc(x.expiry?reportDate(x.expiry):'—')+' · шаг '+esc(x.step)+' пт. = '+numPrice(x.stepPrice)+
      '. Введите только выделенный капитал, если он ещё не учтён в других позициях. Котировка и результат в капитал автоматически не добавляются.</p>'
  }
  return '<div class="fields">'+field('name','Название',x.name)+
    (market?field('ticker','Тикер MOEX',x.ticker,'text','required readonly'):'')+
    (manual?numberField(stock?'manual':'value','Стоимость позиции, ₽',stock?x.manual??(x.price?value(x):0):x.value):
     numberField('price',k==='custom'?'Цена единицы, ₽':stock?'Цена бумаги, ₽':k==='metals'?'Цена за грамм, ₽':'Цена с НКД, ₽',x.price??0,'min="0" '+locked)+
     integer('lot',k==='custom'?'Единиц в лоте':k==='metals'?'Граммов в лоте':'Бумаг в лоте',x.lot??1,1,locked)+integer('lots','Количество лотов',x.lots??1,0))+
    weightField+
    '</div><p class="hint">'+(shared?'Цель задана для всего составного актива.':'Доли других позиций сохранятся. Целевая сумма в группе — 100%.')+'</p>'
}
function picker(k,x){
  const options=k==='custom'?[]:[['market','Поиск MOEX']]
  if(!isDerivative(k))options.push(['custom','Вручную по лотам'],['manual','Общая стоимость'])
  const hint=isDerivative(k)?'Код, базовый актив, дата или страйк':k==='metals'?'GLDRUB, серебро, платина, палладий':k==='bonds'?'ОФЗ, номер выпуска, эмитент или ISIN':'Название, тикер или ISIN'
  const filters=k==='options'?'<div class="row optionFilters"><select id="optionType" aria-label="Тип опциона"><option value="">Call и Put</option><option value="C">Call</option><option value="P">Put</option></select><input id="strike" type="number" placeholder="Страйк" step="any"><input id="expiry" type="date" aria-label="Последний день торгов"></div>':k==='bonds'?'<select id="bondBoard" aria-label="Режим торгов облигаций"><option value="">Все выпуски</option><option value="FX">Валютный номинал</option><option value="TQOB">Государственные · TQOB</option><option value="TQCB">Корпоративные и другие · TQCB</option><option value="TQRD">Облигации Д · TQRD</option></select>':''
  return '<div class="modes">'+options.map(([key,title])=>`<button type="button" class="light" data-mode="${key}">${title}</button>`).join('')+
    '</div><div id="lookup"><input id="findAsset" type="search" placeholder="'+hint+'" autocomplete="off">'+filters+'<div id="matches"></div></div><div id="assetFields"></div>'
}
function findBonds(start=0){
  const state=ui.editing, q=$('findAsset').value.trim(), board=$('bondBoard').value
  clearTimeout(state.timer)
  const token=state.searchToken=Symbol()
  if(!start)state.catalog={}
  const short=q.length<2&&!(board==='FX'&&!q)
  $('matches').textContent=short?'Введите хотя бы два символа для поиска на MOEX.':'Ищем облигации на MOEX…'
  if(short)return
  const active=()=>ui.editing===state&&modal.open&&state.mode==='market'&&state.searchToken===token
  state.timer=setTimeout(async()=>{
    if(!active())return
    try{
      const result=await request('/bonds/search?'+new URLSearchParams({q,board,start}))
      if(!active())return
      Object.assign(state.catalog,result.quotes)
      state.missing=result.missing
      state.next=result.next
      state.quoteTime=result.time
      searchAssets()
    }catch(err){
      if(active())$('matches').textContent=err.message
    }
  },start?0:300)
}
function searchAssets(){
  const {catalog}=ui.editing
  if(!catalog)return
  const norm=s=>s.toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]/g,'')
  const q=ui.editing.kind==='bonds'?'':norm($('findAsset').value)
  const board=$('bondBoard')?.value
  const side=$('optionType')?.value,strike=$('strike')?.value,expiry=$('expiry')?.value
  const hits=Object.entries(catalog).filter(([ticker,r])=>
    (!board||board==='FX'||board===r.board)&&(!side||side===r.option)&&(!strike||+strike===r.strike)&&
    (!expiry||r.expiry===expiry)&&(!q||norm([ticker,r.name,r.title,r.isin,r.latin,r.reg,r.board,r.maturity,r.maturity&&reportDate(r.maturity),r.asset,r.expiry,r.expiry&&reportDate(r.expiry),r.underlying,r.strike].join(' ')).includes(q)))
  if(q)hits.sort(([a],[b])=>Number(norm(b).startsWith(q))-Number(norm(a).startsWith(q)))
  const limit=ui.editing.limit||40
  const unavailable=(ui.editing.missing||[]).filter(k=>k!=='Курс ЦБ')
  const warning=(ui.editing.missing?.includes('Курс ЦБ')?'<small>Нет курса ЦБ. Выпуски без рублёвой оценки скрыты.</small>':'')+
    (unavailable.length?'<small>Недоступны режимы '+esc(unavailable.join(', '))+'</small>':'')
  $('matches').innerHTML=warning+hits.slice(0,limit).map(([ticker,r])=>{
    if(isDerivative(ui.editing.kind)){
      const term=r.option?' · '+(r.option==='C'?'Call':'Put')+' '+num(r.strike):''
      return `<button type="button" data-pick="${esc(ticker)}"><span><b>${esc(r.name)}</b><small>${esc(ticker)} · ${esc(reportDate(r.expiry))}${term} · ${esc(r.field)}</small></span><b>${num(r.price)} пт.</b></button>`
    }
    const maturity=r.maturity?' · до '+reportDate(r.maturity):''
    return `<button type="button" data-pick="${esc(ticker)}"><span><b>${esc(r.name)}</b><small>${esc(ticker)} · ${esc(r.board)}${esc(bondCurrency(r))}${r.rateDate?' · ЦБ '+esc(reportDate(r.rateDate)):''} · лот ${r.lot} ${r.unit||'шт.'}${maturity}</small></span><b>${numPrice(r.price)}${r.unit?' / г':''}</b></button>`
  }).join('')+(hits.length>limit?'<button type="button" id="moreAssets">Показать ещё · '+limit+' из '+hits.length+'</button>':
    ui.editing.kind==='bonds'&&ui.editing.next?'<button type="button" id="moreBonds">Показать ещё на MOEX</button>':
    '<small>'+(hits.length?'Найдено '+hits.length:'Нет совпадений. Уточните запрос.')+'</small>')
}
async function setMode(mode){
  const state=ui.editing, {kind,original}=state
  const current=$('assetFields')
  const draft=current.querySelector('input')?Object.fromEntries(new FormData($('rowForm'))):null
  state.mode=mode
  const market=mode==='market'
  modal.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.mode===mode))
  $('lookup').hidden=!market
  const selected=market&&!original.ticker?null:original
  showAsset(selected)
  if(draft&&!market){
    for(const key of ['name','weight'])if(draft[key]!=null&&current.querySelector('[name="'+key+'"]'))current.querySelector('[name="'+key+'"]').value=draft[key]
    if(mode==='manual'&&draft.price&&draft.lot&&draft.lots){
      current.querySelector('[name="manual"],[name="value"]').value=+(draft.price*draft.lot*draft.lots).toFixed(6)
    }
  }
  if(!market)return
  $('findAsset').value=''
  $('findAsset').focus()
  if(kind==='bonds')return findBonds()
  $('matches').textContent='Загружаем справочник MOEX…'
  try{
    if(!catalogs[kind]||Date.now()-catalogs[kind].stamp>60000){
      const response=await request(quotePaths[kind])
      catalogs[kind]={...response,stamp:Date.now()}
    }
    if(ui.editing!==state||!modal.open||state.mode!=='market')return
    state.catalog=catalogs[kind].quotes
    state.missing=catalogs[kind].missing
    searchAssets()
  }catch(err){
    if(ui.editing===state&&modal.open)$('matches').textContent=err.message+(isDerivative(kind)?'':' Можно добавить актив вручную.')
  }
}
function showAsset(x){
  ui.editing.selected=x
  $('assetFields').innerHTML=x?assetFields(ui.editing.kind,x,ui.editing.mode):''
  $('commit').disabled=!x
}
function openRow(kind,id,remove,path=""){
  const d=structuredClone(dataset.data)
  const original=id===undefined?{}:isAsset(kind)?treeList(d.portfolio,path)[id]:collection(d,kind)[id]
  const label=kind==='transfers'&&original.date?operationDate(original.date)+' · '+rub(original.amount)+' · '+(original.note||''):kind==='operations'&&original.date?operationDate(original.date)+' · '+original.category+' · '+rub(original.amount):kind==='capital'&&id?reportDate(id):original.name||(Array.isArray(original)?original[0]:id)
  ui.editing={kind,id,remove,original,path}
  const head=remove?'Удалить запись?':captions[kind]
  const content=remove?'<p>'+esc(label)+' · '+esc(captions[kind])+'</p>'+
    (isAsset(kind)?'<p>Остальные доли не изменятся.</p>':''):
    isAsset(kind)?picker(kind,original):'<div class="fields">'+formFields(kind,id,original)+'</div>'
  modal.innerHTML=`<form id="rowForm"><h2>${head}</h2>${content}<div id="problem" role="alert"></div><footer><button type="button" class="light" id="cancel">Отмена</button><button id="commit" class="${remove?'red':''}">${remove?'Удалить':'Сохранить'}</button></footer></form>`
  modal.querySelectorAll('input[type=date],input[type=month]').forEach(field=>attachDate(field))
  modal.showModal()
  if(isAsset(kind)&&!remove)setMode(original.ticker||(id===undefined&&kind!=='custom')?'market':original.manual!=null||(id!==undefined&&original.lot==null)?'manual':'custom')
}
function updateRow(d,fields){
  const {kind:k,id,remove,mode,original,selected}=ui.editing
  const list=collection(d,k)
  if(!Array.isArray(list)){
    if(id!==undefined)delete list[id]
    if(remove&&isSnapshot(k)&&d.revaluationChecks)delete d.revaluationChecks[id]
    if(remove)return
    const key=isSnapshot(k)?fields.date:fields.key
    if(!key||key in list)throw Error('Это название или дата уже заняты.')
    delete fields.date
    list[key]=isSnapshot(k)?fields:k==='mapping'?fields.item:fields.amount
    return
  }
  if(remove){
    list.splice(Number(id),1)
    return
  }
  let x=fields
  if(k==='transfers'){
    const {date,amount,note,direction}=fields
    x={date,amount:direction===transferDirections[0]?-amount:amount,note}
  }
  if(original.goalLink)x.goalLink=original.goalLink
  if(k==='categories')x=[fields.category,fields.type]
  if(isAsset(k)){
    if(original.locked)x.locked=true
    x.kind=k
    x.weight=treeNode(d.portfolio,ui.editing.path).compound?(original.weight??0):original.weight!=null&&x.weight===+(original.weight*100).toFixed(10)?original.weight:x.weight/100
    if(mode==='market'){
      if(!x.ticker||analyzePortfolio(d.portfolio).leaves.some(r=>r.node!==list[id]&&r.node.ticker===x.ticker))throw Error('Бумага уже в портфеле. Измените количество в её строке.')
      x.source=selected.source||'Файл'
      if(selected.board)x.board=selected.board
      if(isDerivative(k)){
        Object.assign(x,{lot:1,step:selected.step,stepPrice:selected.stepPrice,expiry:selected.expiry})
        if(k==='options')Object.assign(x,{option:selected.option,strike:selected.strike})
      }else if(k!=='stocks')x.value=+(x.price*x.lot*x.lots).toFixed(6)
    }else if(k!=='stocks'){
      if(k==='metals')x.kind='gold'
      if(mode==='custom')x.value=+(x.price*x.lot*x.lots).toFixed(6)
    }else if(k==='stocks'){
      x.ticker=''
      if(mode==='manual')Object.assign(x,{lot:original.lot||1,lots:0,price:original.price||0})
    }
  }
  if(id===undefined)list.push(x)
  else list[id]=x
}
function goalDialog(index,reopen){
  const goal=dataset.data.funds.goals[index]
  const archived=!!(goal.goalLink||goal.completedOn)
  const queued=archived?null:fundsFor(ui.m).goals.find(x=>x.index===index)
  const selected=goal.goalLink?dataset.data.operations.findIndex(o=>o.goalLink===goal.goalLink):-1
  const op=dataset.data.operations[selected]
  const title=reopen?'Вернуть в активные':archived?'Изменить выполненную цель':'Завершить цель'
  ui.editing={kind:'purchase',index,reopen,archived,selected,queued,query:'',draft:{
    date:goal.completedOn??op?.date??(ui.m>=today.slice(0,7)?today:ui.m+'-01'),
    amount:goal.actualCost??op?.amount??goal.price
  }}
  modal.innerHTML=`<form id="purchaseForm">
    <h2>${title}</h2>
    <div class="purchaseSummary"><strong>${esc(goal.name)}</strong><span>План <b>${rub(goal.price)}</b></span></div>
    ${reopen?'<p>Средства на цель снова будут зарезервированы. Журнал операций не изменится.</p>':`
      <div class="flowModes" role="group" aria-label="Способ завершения">
        <button type="button" data-purchase="link">Из операций</button>
        <button type="button" data-purchase="manual" ${!archived&&!queued?.canBuy?'disabled':''}>Вручную</button>
      </div>
      ${queued&&!queued.canBuy?'<p>'+queued.status+'. Можно привязать уже совершённый расход.</p>':''}
      <div id="purchaseFields"></div>
      ${archived?'<details><summary>Название и параметры цели</summary><div class="fields">'+formFields('goals',index,goal)+'</div></details>':''}`}
    <div id="problem" role="alert"></div><footer><button type="button" id="cancel">Отмена</button>
    <button id="commit">${reopen?'Вернуть в активные':archived?'Сохранить изменения':'Завершить цель'}</button></footer></form>`
  if(!reopen)purchaseMode(goal.completedOn?'manual':'link')
  modal.showModal()
  modal.scrollTop=0
}
function purchaseMode(mode){
  if(ui.editing.purchaseMode===mode)return
  if(ui.editing.purchaseMode==='manual'){
    const {date,amount}=$('purchaseForm').elements
    ui.editing.draft={date:date.value,amount:amount.value}
  }
  ui.editing.purchaseMode=mode
  for(const b of modal.querySelectorAll('[data-purchase]'))b.setAttribute('aria-pressed',String(b.dataset.purchase===mode))
  $('problem').textContent=''
  $('commit').disabled=false
  if(mode==='manual'){
    $('purchaseFields').innerHTML='<div class="fields">'+
      field('date','Дата покупки',ui.editing.draft.date,'date','required max="'+today+'"')+
      numberField('amount','Фактическая стоимость, ₽',ui.editing.draft.amount)+'</div>'+
      '<p>Покупка учитывается в месяце указанной даты. Журнал операций не изменится.</p>'
    return
  }
  $('purchaseFields').innerHTML='<input type="search" id="expenseQuery" aria-label="Поиск расхода" placeholder="Поиск по сумме, дате, категории или счёту"><div id="expenseList"></div><p>Дата и сумма берутся из выбранного расхода.</p>'
  const goal=dataset.data.funds.goals[ui.editing.index]
  const expenses=dataset.data.operations.map((o,i)=>({o,i})).filter(({o})=>o.type===types[1]&&o.amount>0&&(!o.goalLink||o.goalLink===goal.goalLink)&&o.date<=today)
    .sort((a,b)=>Number(b.i===ui.editing.selected)-Number(a.i===ui.editing.selected)||b.o.date.localeCompare(a.o.date)||b.i-a.i)
  const list=$('expenseList')
  $('expenseQuery').value=ui.editing.query
  function filter(){
    const norm=s=>s.toLowerCase().replace(/\s/g,'').replaceAll(',','.')
    ui.editing.query=$('expenseQuery').value
    const query=norm(ui.editing.query)
    const matches=expenses.filter(({o})=>norm([o.amount,o.date,reportDate(o.date),operationDate(o.date),o.category,o.bank,o.note].join(' ')).includes(query))
    list.innerHTML=matches.map(({o,i})=>`<label><input type="radio" name="expense" value="${i}" ${i===ui.editing.selected?'checked':''}><span>${esc(o.category)}<small>${esc([operationDate(o.date),o.bank,o.note].filter(Boolean).join(' · '))}</small></span><b>${rub(o.amount)}</b></label>`).join('')||'<p>Расходов не найдено. Измените запрос или введите сумму вручную.</p>'
    list.scrollTop=0
    $('commit').disabled=!list.querySelector(':checked')
  }
  $('expenseQuery').oninput=filter
  list.onchange=e=>{ui.editing.selected=Number(e.target.value);$('commit').disabled=false}
  filter()
}
async function submitPurchase(form){
  const next=structuredClone(dataset.data),{index,reopen,purchaseMode}=ui.editing
  $('commit').disabled=true
  const oldMonth=ui.m
  try{
    if(reopen)reopenGoal(next,index)
    else{
      const values=Object.fromEntries(new FormData(form))
      const manual=purchaseMode==='manual'?{date:values.date,amount:Number(values.amount)}:null
      if(manual&&!ui.editing.archived){
        if(!ui.editing.queued?.canBuy)throw Error('Покупка пока недоступна')
        if(Math.round((manual.amount-ui.editing.queued.purchaseLimit)*100)>0)
          throw Error('После предыдущих целей доступно '+rub(ui.editing.queued.purchaseLimit))
      }
      const goal=next.funds.goals[index]
      if(ui.editing.archived){
        for(const key of ['name','added','start','priority'])goal[key]=values[key].trim()
        for(const key of ['price','initial','monthly'])goal[key]=Number(values[key])
        if(!goal.name)throw Error('Укажите название цели')
      }
      const unchanged=goal.goalLink&&!manual&&next.operations[values.expense]?.goalLink===goal.goalLink
      if(ui.editing.archived&&!unchanged)reopenGoal(next,index)
      const purchase=unchanged?next.operations[values.expense]:finishGoal(next,index,values.expense,manual)
      if(purchase.date.slice(0,7)>ui.m)ui.m=purchase.date.slice(0,7)
    }
    await save(next,reopen?'Цель снова активна.':ui.editing.archived?'Изменения сохранены':'Цель выполнена')
    modal.close()
  }catch(err){
    ui.m=oldMonth
    $('problem').textContent=err.message
    $('commit').disabled=false
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(!button)return
  const {edit,id,delete:remove,mode,pick,finish,reopen,purchase}=button.dataset
  if(finish!==undefined||reopen!==undefined)return goalDialog(Number(finish??reopen),reopen!==undefined)
  if(purchase)return purchaseMode(purchase)
  if(edit==='capital'){
    const form=$('snapshotForm')
    form.hidden=false
    form.dataset.original=id||''
    form.elements.date.value=id||(today.startsWith(ui.m)?today:ui.m+'-01')
    form.querySelector('button').textContent=id?'Изменить дату':'Добавить снимок'
    attachDate(form.elements.date).focus()
    return
  }
  if(edit||remove)openRow(edit||remove,id,!!remove)
  if(button.id==='cancel')modal.close()
  if(mode)setMode(mode)
  if(button.id==='moreBonds')findBonds(ui.editing.next)
  if(button.id==='moreAssets'){ui.editing.limit=(ui.editing.limit||40)+40;searchAssets()}
  if(pick){
    const quote=ui.editing.catalog[pick]
    const old=ui.editing.original
    showAsset({...quote,ticker:pick,lots:old.lots??1,weight:old.weight,value:old.value,entry:old.ticker===pick?old.entry:quote.price,source:quoteSource(quote,ui.editing.quoteTime||catalogs[ui.editing.kind]?.time)})
    const extra=quote.face?' · номинал '+rub(quote.face)+' · НКД '+numPrice(quote.accrued)+(quote.maturity?' · погашение '+reportDate(quote.maturity):''):''
    $('matches').innerHTML='<small>Выбрано · '+esc(quote.name)+' · '+esc(quote.board)+esc(bondCurrency(quote))+extra+'</small>'
  }
})
modal.addEventListener('input',e=>{
  if(ui.editing.kind==='bonds'&&['findAsset','bondBoard'].includes(e.target.id)){ui.editing.limit=40;return findBonds()}
  if(['findAsset','bondBoard','optionType','strike','expiry'].includes(e.target.id)){ui.editing.limit=40;searchAssets()}
})
modal.addEventListener('keydown',e=>{
  if(e.target.id==='findAsset'&&e.key==='Enter'){
    e.preventDefault()
    $('matches').querySelector('[data-pick]')?.click()
  }
})
modal.addEventListener('invalid',e=>{
  const details=e.target.closest('#purchaseForm details')
  if(details)details.open=true
},true)
modal.addEventListener('submit',async e=>{
  e.preventDefault()
  e.stopPropagation()
  if(e.target.id==='purchaseForm')return submitPurchase(e.target)
  const next=structuredClone(dataset.data), fields={}
  for(const input of e.target.elements){
    if(!input.name)continue
    fields[input.name]=input.type==='number'?input.valueAsNumber:input.value.trim()
    if(input.required&&fields[input.name]===''){$('problem').textContent='Заполните обязательные поля.';return}
  }
  $('commit').disabled=true
  try{
    if(isAsset(ui.editing.kind)){
      updateRow(next,fields)
      const path=ui.editing.path
      const children=treeList(next.portfolio,path)
      changeTree(root=>{
        const parent=treeNode(root,path)
        // Preserve the identity of sibling branches and their expanded state.
        if(ui.editing.remove)parent.children.splice(Number(ui.editing.id),1)
        else if(ui.editing.id===undefined)parent.children.push(children.at(-1))
        else parent.children[ui.editing.id]=children[ui.editing.id]
        folded.delete(parent)
      })
      modal.close()
      return
    }
    updateRow(next,fields)
    if(ui.editing.kind==='operations'&&fields.date&&ui.page===1&&!$('all').checked)ui.m=fields.date.slice(0,7)
    await save(next,ui.editing.remove?'Запись удалена':'Сохранено')
    if(['categories','mapping'].includes(ui.editing.kind)){
      const blocks=document.querySelectorAll('#view details')
      blocks[ui.editing.kind==='categories'?0:1].open=true
    }
    modal.close()
  }catch(err){$('problem').textContent=err.message;$('commit').disabled=false}
})

// Single-value edits use the same validated, versioned write as the full form.
function quickAmount(kind,key,period,raw,display,label){
  return `<button class="quickAmount" data-quick="${kind}" data-key="${esc(key)}" data-month="${period}" data-raw="${raw}" title="${esc(label)}" aria-label="${esc(label)}">${display}</button>`
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-quick]')
  if(!btn)return
  const {quick,key,month:period,raw}=btn.dataset
  const input=document.createElement('input')
  input.type='number'
  input.className='quickInput'
  input.step='any'
  input.required=quick!=='plans'
  if(quick==='plans'||quick==='funds')input.min='0'
  if(quick==='funds') {
    if(key==='rate')input.max='100'
    else input.step='1'
  }
  input.value=raw
  input.setAttribute('aria-label',btn.title)
  btn.replaceWith(input)
  input.focus()
  input.select()
  let cancelled=false
  input.onkeydown=event=>{
    if(event.key==='Escape')cancelled=true
    if(cancelled||event.key==='Enter')input.blur()
  }
  input.onblur=async()=>{
    input.replaceWith(btn)
    if(cancelled||input.value===raw)return
    if(!input.checkValidity()){toast('Проверьте сумму');return}
    const next=structuredClone(dataset.data)
    if(quick==='plans'){
      next.plans[period]??={}
      if(input.value===''){
        delete next.plans[period][key]
        if(!Object.keys(next.plans[period]).length)delete next.plans[period]
      }else next.plans[period][key]=input.valueAsNumber
    }else if(quick==='capital')next.capital[period][key]=input.valueAsNumber
    else if(quick==='funds')next.funds[key]=input.valueAsNumber
    else next.operations[key].amount=input.valueAsNumber
    try{await save(next)}catch(err){toast(err.message)}
  }
})

export { action, catalogs, isAsset, modal, newRow, openRow, quickAmount, quotePaths, quoteSource }
