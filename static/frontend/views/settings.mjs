import {normalizePortfolioValues} from '../domain/rebalance.mjs'
import {translate} from '../locale.mjs'
import { storage } from '../storage/api.mjs'
import { assetTypes, gridDate, gridNumber, gridSections, gridText, makeGrid, nextSort, normalizeHeaders, parseSheet, readGrid, sheetText, sortGridRows, sortHint, tsvDraft } from '../storage/grid.mjs'
import { $, esc } from '../components/format.mjs'
import { icon } from '../components/icons.mjs'
import { dataset, ui } from '../state.mjs'
import { capitalGroups, reconcileCapital } from '../domain/capital.mjs'
import { metricCatalog } from '../analytics/registry.mjs'
import { types } from '../domain/cashflow.mjs'
import { checkMetricData } from '../analytics/formulas.mjs'
import { save } from '../actions.mjs'
import { historyTree } from '../tree.mjs'
import { metricFits } from './metrics.mjs'
import { toast } from '../components/feedback.mjs'
import { render } from '../render.mjs'

let grid, gridMode='tsv'

function toggleGridSort(column,direction=nextSort(grid.column===column?grid.direction:0)){
  grid.column=column
  grid.direction=direction
  grid.rows=sortGridRows(grid,column,direction)
  const area=$('gridArea')
  const {scrollLeft,scrollTop}=area
  area.innerHTML=gridMarkup()
  area.scrollLeft=scrollLeft
  area.scrollTop=scrollTop
}
function tsvEditor(){
  const content=sheetText([grid.headers,...grid.rows],'\t',false)
  return '<div class="row gridTools"><button id="copyText" class="light">Копировать выделенное</button>'+
    '<button id="copyAllText" class="light">Копировать всё</button>'+
    '<button id="tsvExport" class="light">Скачать TSV</button></div>'+
    '<p id="textHelp">Столбцы разделены табуляцией, строки — переносом. Выделите нужный текст и нажмите Ctrl+C. Вставляйте из таблицы через Ctrl+V. При сохранении оставьте заголовки. '+esc(grid.hint)+'</p>'+
    '<textarea id="tsv" aria-label="Данные с табуляцией" aria-describedby="textHelp" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off">'+esc(content)+'</textarea>'
}
function gridMarkup(){
  const {headers,rows,key}=grid
  const head=headers.map((h,i)=>{
    const dir=grid.column===i?grid.direction:0
    const order=dir===1?'ascending':dir===-1?'descending':'none'
    const title=sortHint(dir)
    const remove=i>0&&['plans','capital'].includes(key)?'<button data-dropcol="'+i+'" title="Удалить столбец">'+icon('trash')+'</button>':''
    return '<th aria-sort="'+order+'"><button class="sortColumn" data-sort="'+i+'" title="'+title+'">'+esc(h)+' <span>'+icon(dir===1?'asc':dir===-1?'desc':'sort')+'</span></button>'+remove+'</th>'
  }).join('')
  return '<table class="sheet"><thead><tr><th>№</th>'+head+'<th></th></tr></thead><tbody>'+
    rows.map((r,y)=>'<tr><td>'+(y+1)+'</td>'+headers.map((title,x)=>{
      const list=title==='Код показателя'?'metricIds':title==='Важность'?'priorities':title==='Единица'?'units':(key==='operations'&&x===3)||(key==='categories'&&x===1)?'opTypes':key==='portfolio'&&x===2?'assetTypes':key==='operations'&&x===4?'opCats':''
      const wide=['Статьи','Формула','Формула по отчётам','Код показателя','Название','Категория','Категория расхода','Статья бюджета','Тип операции','Комментарий','Цель','Источник'].includes(title)||list
      const value=esc(r[x]??'')
      const attr='data-y="'+y+'" data-x="'+x+'" aria-label="'+esc(title)+' · '+(y+1)+'"'
      const cell=['Комментарий','Статьи','Формула','Формула по отчётам'].includes(title)?'<textarea rows="1" '+attr+'>'+value+'</textarea>':
        '<input '+attr+' value="'+value+'"'+(list?' list="'+list+'"':'')+'>'
      return '<td class="'+(wide?'wide':'')+'">'+cell+'</td>'
    }).join('')+'<td><button data-droprow="'+y+'" title="Удалить строку" aria-label="Удалить строку '+(y+1)+'">'+icon('trash')+'</button></td></tr>').join('')+'</tbody></table>'
}
function gridEditor(){
  ui.gridDirty=false
  const source=ui.rawKey==='capitalGroups'?capitalGroups():dataset.data[ui.rawKey]??(ui.rawKey==='revaluationChecks'?{}:[])
  grid=makeGrid(ui.rawKey,source,ui.rawKey==='capital'?capitalGroups():null)
  grid.sequence=grid.rows.slice()
  const isTable=gridMode==='table'
  const choices=(id,items)=>'<datalist id="'+id+'">'+items.map(t=>'<option>'+esc(t)+'</option>').join('')+'</datalist>'
  const metricChoices=['favorites','metricSets','formulas'].includes(ui.rawKey)?'<datalist id="metricIds">'+metricCatalog().map(x=>'<option value="'+esc(x.id)+'">'+esc(x.label)+'</option>').join('')+'</datalist>':''
  const params=grid.params.map(([key,label])=>'<label>'+label+'<input data-param="'+key+'" value="'+esc(gridText(key==='allowSales'?Number(!!source.allowSales):source[key]??(key==='rate'?30:'')))+'"></label>').join('')
  return storage.tools()+'<section class="gridEditor"><div class="row"><select aria-label="Раздел данных" id="key" '+(gridMode==='full'?'disabled':'')+'>'+
    Object.entries(gridSections).map(([k,title])=>'<option value="'+k+'" '+(k===ui.rawKey?'selected':'')+'>'+title+'</option>').join('')+
    '</select><div class="modes">'+['tsv','table','json','full'].map(mode=>'<button class="light '+(gridMode===mode?'selected':'')+'" data-gridmode="'+mode+'">'+(mode==='tsv'?'Текст TSV':mode==='table'?'Таблица':mode==='json'?'JSON раздела':'Весь JSON')+'</button>').join('')+
    '</div><button id="gridSave" disabled>Сохранить</button><button class="light" id="gridReset" disabled>Отменить правки</button></div>'+
    ((isTable||gridMode==='tsv')&&params?'<div class="row gridParams">'+params+'</div>':'')+
    (gridMode==='tsv'?tsvEditor():isTable?'<div class="row gridTools"><button id="gridAdd" class="light">'+icon('plus')+' Строка</button>'+
       (['capital','plans'].includes(ui.rawKey)?'<button id="gridColumn" class="light">'+icon('plus')+' Столбец</button>':'')+
       '<button id="gridCopy" class="light">Копировать таблицу</button><button id="gridExport" class="light">Скачать CSV</button><button id="gridImport" class="light">Загрузить CSV</button><input id="gridFile" type="file" accept=".csv,.tsv,.txt" hidden></div>'+
       '<p>Стрелки влево и вправо перемещают между ячейками. Нажмите заголовок для сортировки. Третий клик вернёт исходный порядок. Вставка из Excel — Ctrl+V. '+grid.hint+'</p>'+
       metricChoices+choices('priorities',['Низкая','Обычная','Высокая'])+choices('units',['₽','%'])+choices('opTypes',types)+choices('opCats',dataset.data.categories.map(r=>r[0]))+choices('assetTypes',Object.values(assetTypes))+
       '<div id="gridArea">'+gridMarkup()+'</div>':
       '<p>Доли в JSON указываются от 0 до 1. Даты в формате ГГГГ-ММ-ДД.</p><textarea id="raw" spellcheck="false">'+esc(JSON.stringify(gridMode==='full'?dataset.data:source,null,2))+'</textarea>')+
    '<div class="gridBottom"><small id="gridState">'+(gridMode==='full'?'Весь набор данных':gridMode==='json'?'Редактор JSON':'Строк данных · '+grid.rows.length)+'</small><div class="row"><button class="light" id="download">Скачать весь JSON</button><button id="uploadDataset">Загрузить JSON</button><input id="datasetFile" type="file" accept=".json,application/json" hidden></div></div><div role="alert" id="gridError"></div></section>'
}
function markGrid(){
  ui.gridDirty=true
  $('gridState').textContent='Есть несохранённые изменения'+(gridMode==='table'?' · Строк '+grid.rows.length:'')
  $('gridSave').disabled=$('gridReset').disabled=false
  $('gridError').textContent=''
}
function redrawGrid(y,x){
  const area=$('gridArea')
  const {scrollLeft,scrollTop}=area
  area.innerHTML=gridMarkup()
  area.scrollLeft=scrollLeft;area.scrollTop=scrollTop
  if(y!==undefined)area.querySelector('[data-y="'+y+'"][data-x="'+x+'"]')?.focus()
  markGrid()
}
function gridDiscard(){
  return !ui.gridDirty||confirm(translate('Отменить несохранённые изменения таблицы?'))
}
function addGridRow(){
  const row=grid.headers.map(()=> '')
  if(grid.key==='portfolio'){
    let n=grid.rows.length+1
    while(grid.rows.some(r=>r[0]==='N'+n))n++
    row[0]='N'+n;row[2]='Категория';row[4]='0'
  }
  grid.rows.push(row)
  grid.sequence.push(row)
}
function pasteGrid(matrix,y,x,replace=false){
  if(!matrix.length)throw Error('Нет данных')
  if(replace||x===0)normalizeHeaders(grid,matrix[0])
  if(grid.key==='portfolio'&&matrix[0].length===12&&matrix[0].every((h,i)=>h===grid.headers[i])){
    matrix[0]=grid.headers.slice()
  }
  const hasHeader=matrix[0].length===grid.headers.length&&grid.headers.every((h,i)=>h===matrix[0][i])
  if(replace&&!hasHeader)throw Error('Заголовки должны совпадать с таблицей. Скачайте CSV этого раздела как образец.')
  if(hasHeader)matrix=matrix.slice(1)
  if(matrix.some(row=>row.length+x>grid.headers.length))throw Error('Недостаточно столбцов для вставки')
  if(replace){
    if(!confirm(translate('Заменить строки в редакторе? Файл изменится только после сохранения.')))return
    grid.rows=[];grid.sequence=[];grid.direction=0
  }
  for(const [i,row] of matrix.entries()){
    if(!grid.rows[y+i]){const empty=grid.headers.map(()=>'');grid.rows.push(empty);grid.sequence.push(empty)}
    row.forEach((v,j)=>grid.rows[y+i][x+j]=v.replace(/^'(?=\s*[=+@-])/,''))
  }
  redrawGrid(y,x)
}
async function storeGrid(){
  const options={}
  for(const el of document.querySelectorAll('[data-param]')){
    const k=el.dataset.param
    if(k==='updated'){if(el.value||dataset.data.portfolio.updated)options.updated=el.value.trim();continue}
    if(k==='allowSales'){
      if(!['0','1'].includes(el.value))throw Error('Для продаж укажите 1 или 0')
      options.allowSales=el.value==='1';continue
    }
    options[k]=k==='start'?gridDate(el.value,true):gridNumber(el.value)
  }
  let sectionData
  try{
    if(gridMode==='tsv'){
      const draft=tsvDraft(grid,$('tsv').value)
      try{sectionData=readGrid(draft,dataset.data[ui.rawKey],options)}
      catch(err){
        err.message=err.message.replace(/^Строка (\d+)/,(_,n)=>'Строка '+(+n+1))
        throw err
      }
    }else if(gridMode==='table')sectionData=readGrid({...grid,rows:grid.sequence},dataset.data[ui.rawKey],options)
    else sectionData=JSON.parse($('raw').value)
  }catch(error){
    if(gridMode==='table')error.message=error.message.replace(/^Строка (\d+)/,(_,n)=>'Строка '+(grid.rows.indexOf(grid.sequence[n-1])+1))
    throw error
  }
  const sortColumn=grid.column,sortDirection=grid.direction
  if(gridMode==='full')return replaceDataset(sectionData,'из редактора JSON')
  if(ui.rawKey==='portfolio'&&!Array.isArray(sectionData?.children))throw Error('Для портфеля укажите массив children')
  $('gridSave').disabled=true
  try{
    const next={...dataset.data,[ui.rawKey]:sectionData}
    if(ui.rawKey==='portfolio')normalizePortfolioValues(next.portfolio)
    if(ui.rawKey==='revaluationChecks')validateChecks(next)
    checkMetricData(next)
    await save(next)
    if(ui.rawKey==='portfolio')historyTree.length=0
    if(sortDirection&&sortColumn<grid.headers.length){
      toggleGridSort(sortColumn,sortDirection)
    }
  }finally{if(ui.gridDirty)$('gridSave').disabled=false}
}
function validateChecks(next){
  const dates=Object.keys(next.capital).sort()
  for(const [date,formula] of Object.entries(next.revaluationChecks??{})){
    const index=dates.indexOf(date)
    if(index<0)throw Error('Нет снимка для сверки за '+date)
    try{
      reconcileCapital(formula,{row:next.capital[date],revaluation:0},{row:next.capital[dates[index-1]]??{}})
    }catch(error){throw Error(date+' · '+error.message)}
  }
}
async function replaceDataset(next,description){
  for(const k of ['operations','categories','portfolio','funds','mapping','capital','plans']){
    if(!next?.[k]||typeof next[k]!=='object'||Array.isArray(next[k])!==['categories','operations'].includes(k))throw Error('Нет раздела «'+gridSections[k]+'»')
  }
  if(!Array.isArray(next.funds.goals)||!Array.isArray(next.portfolio.children))throw Error('Проверьте структуру целей и портфеля')
  normalizePortfolioValues(next.portfolio)
  validateChecks(next)
  checkMetricData(next)
  if(!confirm(ui.language==='en'?`Replace the entire dataset? The new data contains ${next.operations.length} transactions and ${Object.keys(next.capital).length} snapshots. Current data and unsaved changes will be replaced.`:`Заменить весь набор данных ${description}? Операций — ${next.operations.length}, снимков — ${Object.keys(next.capital).length}. Текущие данные и несохранённые правки будут заменены.`))return
  await save(next,'Набор данных загружен',{replace:true})
  historyTree.length=0
  ui.metricKeys=['net'];metricFits.clear();ui.primary=0;ui.metricWindow=0
}
function gridProblem(err){
  if($('gridError'))$('gridError').textContent=err.message
  toast(err.message)
}
function gridEvents(){
  window.addEventListener('beforeunload',event=>{
    if(ui.gridDirty){event.preventDefault();event.returnValue=''}
  })
  document.addEventListener('input',e=>{
    const el=e.target
    if(!el.closest('.gridEditor'))return
    if(el.dataset.y!==undefined)grid.rows[+el.dataset.y][+el.dataset.x]=el.value
    if(!['datasetFile','gridFile','key'].includes(el.id))markGrid()
  })
  document.addEventListener('paste',e=>{
    const el=e.target
    if(el.dataset.y===undefined)return
    const text=e.clipboardData.getData('text/plain')
    if(!/[\t\r\n]/.test(text))return
    e.preventDefault()
    try{pasteGrid(parseSheet(text,'\t'),+el.dataset.y,+el.dataset.x)}catch(err){gridProblem(err)}
  })
  document.addEventListener('keydown',e=>{
    const el=e.target
    if(!el.closest('.gridEditor'))return
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
      e.preventDefault();$('gridSave').click();return
    }
    if(el.id==='tsv'&&e.key==='Tab'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault()
      el.setRangeText('\t',el.selectionStart,el.selectionEnd,'end')
      markGrid()
      return
    }
    if(el.dataset.y!==undefined&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      const x=+el.dataset.x+(e.key==='ArrowLeft'?-1:1)
      const next=$('gridArea').querySelector(`[data-y="${el.dataset.y}"][data-x="${x}"]`)
      if(next){next.focus();next.select();next.scrollIntoView({block:'nearest',inline:'nearest'})}
      return
    }
    if(el.tagName==='TEXTAREA'&&e.key==='Enter'&&e.shiftKey)return
    if(el.dataset.y===undefined||e.altKey||!['Enter','ArrowDown','ArrowUp'].includes(e.key))return
    if(el.list&&e.key!=='Enter')return
    e.preventDefault()
    const y=+el.dataset.y+(e.key==='ArrowUp'||e.shiftKey?-1:1)
    if(y===grid.rows.length){addGridRow();redrawGrid(y,+el.dataset.x)}
    $('gridArea').querySelector('[data-y="'+y+'"][data-x="'+el.dataset.x+'"]')?.select()
  })
  document.addEventListener('change',async e=>{
    if(e.target.id==='datasetFile'&&e.target.files[0]){
      const file=e.target.files[0],source=grid
      e.target.value=''
      try{
        if(file.size>20000000)throw Error('Допустимо до 20 МБ')
        const next=await storage.importFile(file)
        if(grid!==source||ui.page!==8)return
        await replaceDataset(next,`файлом «${file.name}»`)
      }catch(err){gridProblem(err)}
      return
    }
    if(e.target.id==='key'){
      if(!gridDiscard()){e.target.value=ui.rawKey;return}
      {ui.rawKey=e.target.value;render()}
    }
    if(e.target.id==='gridFile'&&e.target.files[0]){
      const file=e.target.files[0],source=grid
      e.target.value=''
      try{
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
        if(grid!==source||ui.page!==8)return
        const first=text.split(/\r?\n/,1)[0]
        pasteGrid(parseSheet(text,first.includes('\t')?'\t':first.includes(';')?';':','),0,0,true)
      }catch(err){gridProblem(err)}
    }
  })
  document.addEventListener('click',async e=>{
    const local=e.target.closest('.localTools button')
    if(local){
      try{await storage.choose(local.dataset.start,replaceDataset)}catch(error){gridProblem(error)}
      return
    }
    const b=e.target.closest('.gridEditor button')
    if(!b)return
    const {gridmode,droprow,dropcol}=b.dataset
    try{
      if(gridmode&&gridMode!==gridmode&&gridDiscard()){gridMode=gridmode;render()}
      if(b.dataset.sort!==undefined)toggleGridSort(+b.dataset.sort)
      if(b.id==='uploadDataset')$('datasetFile').click()
      if(b.id==='gridSave')await storeGrid()
      if(b.id==='gridReset'&&gridDiscard())render()
      if(b.id==='gridAdd'){addGridRow();redrawGrid(grid.rows.length-1,0)}
      if(droprow!==undefined){const [removed]=grid.rows.splice(+droprow,1);grid.sequence.splice(grid.sequence.indexOf(removed),1);redrawGrid()}
      if(b.id==='gridColumn'){
        const name=prompt(translate('Название статьи'))?.trim()
        if(!name)return
        if(grid.headers.includes(name))throw Error('Такой столбец уже есть')
        grid.headers.push(name);grid.rows.forEach(r=>r.push(''));redrawGrid(0,grid.headers.length-1)
      }
      if(dropcol!==undefined&&confirm(ui.language==='en'?`Delete column “${grid.headers[dropcol]}” and all its values?`:'Убрать столбец «'+grid.headers[dropcol]+'» со всеми значениями?')){
        if(grid.column===+dropcol){grid.rows=grid.sequence.slice();grid.direction=0}
        else if(grid.column>+dropcol)grid.column--
        grid.headers.splice(+dropcol,1);grid.rows.forEach(r=>r.splice(+dropcol,1));redrawGrid()
      }
      if(b.id==='copyText'||b.id==='copyAllText'){
        const el=$('tsv')
        const text=b.id==='copyText'?el.value.slice(el.selectionStart,el.selectionEnd):el.value
        if(!text){el.focus();toast('Сначала выделите нужный фрагмент текста');return}
        await navigator.clipboard.writeText(text)
        el.focus()
        toast('Скопировано')
      }
      if(b.id==='tsvExport'){
        const link=document.createElement('a')
        link.href=URL.createObjectURL(new Blob(['\uFEFF',$('tsv').value],{type:'text/tab-separated-values;charset=utf-8'}))
        link.download=grid.key+'.tsv';link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      }
      if(b.id==='gridCopy'){
        await navigator.clipboard.writeText(sheetText([grid.headers,...grid.rows],'\t'))
        toast('Таблица скопирована с заголовками')
      }
      if(b.id==='gridExport'){
        const link=document.createElement('a')
        link.href=URL.createObjectURL(new Blob(['\uFEFF',sheetText([grid.headers,...grid.rows],';')],{type:'text/csv;charset=utf-8'}))
        link.download=grid.key+'.csv';link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      }
      if(b.id==='gridImport')$('gridFile').click()
    }catch(err){gridProblem(err)}
  })
}
if(typeof document!=='undefined')gridEvents()

export { grid, gridDiscard, gridEditor }
