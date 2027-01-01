// The grid is a draft. Only the selected JSON section is replaced on save.
const gridSections={
  operations:'Операции',transfers:'Переводы по вкладам и инвестициям',categories:'Категории операций',plans:'План бюджета',
  mapping:'Связь категорий со статьями бюджета',funds:'Цели и фонды',
  capital:'Снимки капитала',revaluationChecks:'Сверка переоценки',capitalGroups:'Группы и правила капитала',portfolio:'Структура портфеля',
  favorites:'Избранные показатели',formulas:'Формулы показателей',metricSets:'Наборы графиков'
}
const opKeys=['date','bank','amount','type','category','note','goalLink']
const goalKeys=['name','price','start','monthly','initial','added','goalLink','completedOn','actualCost','priority']
const assetTypes={category:'Категория',compound:'Составной актив',stocks:'Акция',bonds:'Облигация',gold:'Золото',metals:'Драгметалл',custom:'Актив',futures:'Фьючерс',options:'Опцион'}
const assetHeaders=['ID','Родитель','Тип','Название','Целевая доля в группе, %','Тикер','Цена, ₽','Размер лота','Лотов','Оценка, ₽','Режим торгов','Источник','Вход, пт.','Шаг, пт.','Цена шага, ₽','Последний день торгов','Call/Put','Страйк','Блокировка ребалансировки']
const gridText=v=>String(v??'')
const weightText=w=>gridText(+(w*100).toFixed(12))
function makeGrid(key,source,groups){
  let headers, rows, params=[],hint=''
  const originals=new Map()
  if(key==='capitalGroups'){
    headers=['Группа','Общий капитал','Финансовый капитал','Свободные средства','Долги','Имущество','Статьи']
    rows=source.map(g=>[g.name,...g.rules,g.items.join('\n')])
    hint='1 — прибавить, −1 — вычесть, 0 — исключить. Каждую статью вводите с новой строки в последней ячейке (Shift+Enter). Ипотека учитывается в имуществе.'
  }else if(key==='revaluationChecks'){
    headers=['Дата снимка','Формула по отчётам']
    rows=Object.entries(source)
    hint='По одной формуле на конечную дату периода. Из переоценки вычитается результат формулы.'
  }else if(key==='favorites'){
    headers=['Код показателя'];rows=source.map(id=>[id])
  }else if(key==='formulas'){
    headers=['Название','Формула','Единица'];rows=source.map(x=>[x.name,x.expression,x.unit])
    hint='Пример формулы — [income] - [expense]. Единица — ₽ или %. Доли вводите от 0 до 1. Создать формулу можно в «Показателях».'
  }else if(key==='metricSets'){
    headers=['Название','Код показателя','Основной','Линейный тренд','Экспоненциальный тренд','Среднее']
    rows=source.flatMap(set=>set.lines.map(l=>[set.name,l.id,l.main?1:0,...['linear','exp','mean'].map(k=>l.fits.includes(k)?1:0)]))
    hint='Одна строка на показатель. Для выбора основного ряда и трендов используйте 1 или 0.'
  }else if(key==='transfers'){
    headers=['Дата','Сумма, ₽','Комментарий']
    rows=source.map(x=>[x.date,x.amount,x.note])
    hint='Минус — на вклад или в инвестиции. Плюс — обратно на счёт, включая выплаченные проценты.'
  }else if(key==='operations'){
    headers=['Дата','Счёт','Сумма, ₽','Тип операции','Категория','Комментарий','Связь с целью']
    rows=source.map(x=>opKeys.map(k=>x[k]))
    hint='Дата — ГГГГ-ММ-ДД или ДД.ММ.ГГГГ. Знак операции определяется типом.'
  }else if(key==='categories'){
    headers=['Категория','Тип операции']
    rows=source.map(row=>row.slice())
  }else if(key==='mapping'){
    headers=['Категория расхода','Статья бюджета']
    rows=Object.entries(source)
    hint='Укажите, в какую статью бюджета попадают расходы и возвраты каждой категории.'
  }else if(key==='plans'||key==='capital'){
    const keys=key==='capital'&&groups?groups.flatMap(g=>g.items):[...new Set(Object.values(source).flatMap(row=>Object.keys(row)))]
    headers=[key==='plans'?'Месяц':'Дата снимка',...keys]
    rows=Object.entries(source).map(([period,row])=>[period,...keys.map(k=>row[k])])
    hint=key==='plans'?'Месяц — ГГГГ-ММ. Пустая ячейка означает отсутствие плана, ноль — нулевой лимит.':'Одна строка — снимок на начало дня. Долги вводите положительными числами.'
  }else if(key==='funds'){
    headers=['Цель','Стоимость, ₽','Начало взносов','Взнос в месяц, ₽','Уже отложено, ₽','Дата добавления','Связь с целью','Выполнено вручную','Фактическая стоимость, ₽','Важность']
    rows=source.goals.map(x=>goalKeys.map(k=>x[k]))
    params=[['rate','Целевая норма сбережений, %'],['pause','Пауза перед покупкой, дней']]
    hint='Начало взносов — ГГГГ-ММ. Дата добавления — ГГГГ-ММ-ДД.'
  }else{
    headers=assetHeaders.slice()
    params=[['target','Цель портфеля, ₽'],['deposit','Пополнение, ₽'],['allowSales','Разрешить продажи (1 или 0)'],['updated','Дата обновления котировок']]
    rows=[]
    function walk(items,parent,compound=false){
      for(const x of items){
        const id='N'+(rows.length+1)
        originals.set(id,x)
        rows.push([id,parent,assetTypes[x.compound?'compound':x.children?'category':x.kind],x.name,compound?'':weightText(x.weight),
          x.ticker,x.price,x.lot,x.lots,x.manual??(x.lot!=null&&!['futures','options'].includes(x.kind)?'':x.value),x.board,x.source,x.entry,x.step,x.stepPrice,x.expiry,x.option,x.strike,x.locked?'1':''])
        if(x.children)walk(x.children,id,x.compound)
      }
    }
    walk(source.children,'')
    hint='Для общей цели выберите тип «Составной актив». У его позиций долю оставьте пустой. В «Родитель» укажите ID категории или оставьте поле пустым для верхнего уровня. Доля в группе — от 0 до 100. Для ручной оценки укажите сумму без тикера.'
  }
  return {key,headers,rows:rows.map(r=>r.map(gridText)),params,hint,originals}
}
const numericLiteral=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
function gridNumber(value){
  const text=gridText(value).trim()
  if(!numericLiteral.test(text)||!Number.isFinite(+text))throw Error('Введите число с десятичной точкой без разделителей тысяч, например 1234.56')
  return +text
}
function gridDate(value,month=false){
  let text=value.trim()
  const ru=text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if(ru)text=ru[3]+'-'+ru[2].padStart(2,'0')+'-'+ru[1].padStart(2,'0')
  if(month&&text.endsWith('-01')&&text.length===10)text=text.slice(0,7)
  const day=month?text+'-01':text
  const d=new Date(day+'T00:00:00Z')
  if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==day)throw Error(month?'Нужен месяц ГГГГ-ММ':'Нужна дата ГГГГ-ММ-ДД')
  return text
}
function readGrid(grid,source,options={}){
  const {key,headers,rows,originals}=grid
  const result=[], entries=new Map(), nodes=new Map()
  let row=0,col=0
  function fail(message){throw Error('Строка '+(row+1)+' · '+headers[col]+' — '+message)}
  function at(i,convert=v=>v){
    col=i
    try{return convert(rows[row][i]??'')}catch(e){fail(e.message)}
  }
  const required=i=>at(i).trim()||fail('Заполните ячейку')
  const number=i=>at(i,gridNumber)
  const date=(i,month=false)=>at(i,v=>gridDate(v,month))
  for(;row<rows.length;row++){
    const r=rows[row]
    if(r.every(v=>!v.trim()))continue
    if(key==='capitalGroups'){
      result.push({name:required(0),rules:[1,2,3,4,5].map(number),items:at(6).split(/\r?\n/).map(x=>x.trim()).filter(Boolean)})
    }else if(key==='favorites')result.push(required(0))
    else if(key==='formulas')result.push({name:required(0),expression:required(1),unit:required(2)})
    else if(key==='metricSets'){
      const name=required(0)
      if(!entries.has(name))entries.set(name,{name,lines:[]})
      const enabled=i=>{const v=at(i).trim();if(v&&!['0','1'].includes(v))fail('Введите 1 или 0');return v==='1'}
      entries.get(name).lines.push({id:required(1),main:enabled(2),fits:['linear','exp','mean'].filter((_,i)=>enabled(i+3))})
    }else if(key==='transfers'){
      const amount=number(1)
      if(!amount)fail('Укажите ненулевую сумму перевода')
      result.push({date:date(0),amount,note:at(2)})
    }else if(key==='operations'){
      const x=Object.fromEntries(opKeys.map((k,i)=>[k,r[i]??'']))
      if(!x.goalLink)delete x.goalLink
      x.date=date(0);x.amount=number(2);x.type=required(3)
      if(!['Доход внешний','Расход','Уменьшение расхода','Доход на капитал','Расход на капитал'].includes(x.type))fail('Неизвестный тип операции')
      result.push(x)
    }else if(key==='funds'){
      result.push({name:required(0),price:number(1),start:date(2,true),monthly:number(3),initial:number(4),added:date(5),...(r[6]?{goalLink:r[6]}:{}),...(r[7]||r[8]?{completedOn:date(7),actualCost:number(8)}:{}),...(r[9]?{priority:required(9)}:{})})
    }else if(key==='categories'){
      result.push([required(0),required(1)])
    }else if(key==='portfolio'){
      const id=required(0)
      if(nodes.has(id))fail('ID повторяется')
      const parent=at(1).trim()
      const kind=Object.keys(assetTypes).find(k=>assetTypes[k].toLowerCase()===at(2).trim().toLowerCase()||k===at(2).trim())
      if(!kind)fail('Допустимы Категория, Составной актив, Актив, Акция, Облигация, Драгметалл, Золото, Фьючерс или Опцион')
      const old=originals.get(id)
      const name=required(3), percent=at(4).trim()?number(4):null
      if(percent<0||percent>100)fail('Укажите долю от 0 до 100')
      const weight=percent==null?old?.weight??0:old&&old.weight!=null&&weightText(old.weight)===r[4]?old.weight:percent/100
      const x={name,weight}
      const lock=at(18).trim()
      if(lock==='1')x.locked=true
      else if(lock&&lock!=='0')fail('Укажите 1 для блокировки или 0 для снятия')
      let ticker=at(5).trim().toUpperCase()
      if(kind==='metals'&&/^(GLD|SLV|PLT|PLD)RUB$/.test(ticker))ticker+='_TOM'
      if(kind==='category'||kind==='compound'){
        if(kind==='compound')x.compound=true
        if(r.slice(5,18).some(v=>v.trim()))fail('У категории не должно быть параметров бумаги')
        x.children=[]
      }else{
        x.kind=kind
        if(kind==='futures'||kind==='options'){
          Object.assign(x,{ticker:required(5),price:number(6),lot:1,lots:number(8),value:number(9),
            entry:number(12),step:number(13),stepPrice:number(14),expiry:date(15)})
          if(kind==='options'){
            x.option=required(16).toUpperCase().replace(/^CALL$/,'C').replace(/^PUT$/,'P')
            x.strike=number(17)
          }
        }else if(kind==='custom'||kind==='gold'||(kind==='bonds'&&!ticker)){
          if(ticker)fail('У ручной позиции не должно быть тикера')
          if(r.slice(6,9).some(v=>v.trim())){
            if(r[9])fail('Для позиции с лотами оставьте оценку пустой')
            x.price=number(6);x.lot=number(7);x.lots=number(8)
            if(!Number.isInteger(x.lot)||x.lot<1||!Number.isInteger(x.lots)||x.lots<0)fail('Проверьте размер и количество лотов')
            x.value=+(x.price*x.lot*x.lots).toFixed(6)
          }else x.value=number(9)
        }else{
          x.ticker=ticker
          x.price=r[6]?number(6):0
          x.lot=r[7]?number(7):1
          x.lots=r[8]?number(8):0
          if(!Number.isInteger(x.lot)||x.lot<1||!Number.isInteger(x.lots)||x.lots<0)fail('Проверьте размер и количество лотов')
          if(ticker&&r[9]){col=9;fail('Для биржевой бумаги оставьте оценку пустой')}
          if(kind==='stocks'&&r[9])x.manual=number(9)
          if(kind==='bonds'||kind==='metals')x.value=+(x.price*x.lot*x.lots).toFixed(6)
        }
        if(r[10])x.board=r[10]
        if(r[11])x.source=r[11]
      }
      nodes.set(id,{parent,x,row})
    }else{
      const k=key==='mapping'?required(0):date(0,key==='plans')
      if(entries.has(k))fail('Значение повторяется')
      if(key==='revaluationChecks')entries.set(k,required(1).replace(/^'(?=\s*[=+@-])/,''))
      else if(key==='mapping')entries.set(k,required(1))
      else entries.set(k,Object.fromEntries(headers.flatMap((h,i)=>i&&r[i]?.trim()?[[h,number(i)]]:[])))
    }
  }
  if(key==='portfolio'){
    for(const [id,item] of nodes){
      row=item.row;col=1
      const seen=new Set([id])
      let parent=item.parent
      while(parent){
        if(seen.has(parent))fail('Циклическая вложенность')
        seen.add(parent)
        const group=nodes.get(parent)
        if(!group?.x.children)fail('Не найдена категория '+parent)
        parent=group.parent
      }
      const owner=nodes.get(item.parent)?.x
      if(owner?.compound){
        if(item.x.children)fail('В составном активе допустимы только отдельные позиции')
      }else if(!at(4).trim())fail('Укажите целевую долю')
      const list=item.parent?owner.children:result
      list.push(item.x)
    }
    return {...source,...options,children:result}
  }
  if(key==='funds')return {...source,...options,goals:result}
  if(key==='metricSets')return [...entries.values()]
  return ['operations','transfers','categories','capitalGroups','favorites','formulas'].includes(key)?result:Object.fromEntries(entries)
}

// CSV and spreadsheet clipboard formats share quoted-field escaping.
function parseSheet(text,separator){
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  const out=[], record=[]
  let quoted=false,cell=''
  for(let i=0;i<text.length;i++){
    const c=text[i]
    if(quoted){
      if(c!=='"')cell+=c
      else if(text[i+1]==='"'){cell+='"';i++}
      else quoted=false
    }else if(c==='"'&&!cell)quoted=true
    else if(c===separator||c==='\n'){
      record.push(cell);cell=''
      if(c==='\n')out.push(record.splice(0))
    }else cell+=c
  }
  if(quoted)throw Error('Незакрытые кавычки в таблице')
  if(record.length||cell||!text.endsWith('\n'))out.push([...record,cell])
  return out
}
function sheetText(rows,sep,protect=true){
  return rows.map(row=>row.map(v=>{
    let s=String(v)
    if(protect&&/^[\s]*[=+@-]/.test(s)&&!numericLiteral.test(s))s="'"+s
    return s.includes(sep)||/["\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s
  }).join(sep)).join('\r\n')
}
const sheetCollator=new Intl.Collator('ru',{numeric:true,sensitivity:'base'})
function sortGridRows(g,column,direction){
  const source=g.sequence||g.rows
  if(!direction)return source.slice()
  const numeric=(['plans','capital'].includes(g.key)&&column>0)||
    (g.key==='transfers'&&column===1)||(g.key==='operations'&&column===2)||(g.key==='funds'&&[1,3,4,8].includes(column))||
    (g.key==='portfolio'&&[4,6,7,8,9,12,13,14,17].includes(column))
  const date=(['operations','transfers','capital','revaluationChecks','plans'].includes(g.key)&&column===0)||
    (g.key==='funds'&&[2,5,7].includes(column))
  const values=new Map(source.map(row=>{
    const v=row[column].trim()
    if(!v)return [row,null]
    try{
      if(numeric)return [row,gridNumber(v)]
      if(date)return [row,gridDate(v,g.key==='plans'||(g.key==='funds'&&column===2))]
    }catch{ /* Keep invalid draft cells visible for correction. */ }
    return [row,v]
  }))
  const compare=(a,b)=>{
    const x=values.get(a),y=values.get(b)
    if(x===null||y===null)return Number(x===null)-Number(y===null)
    return direction*(typeof x==='number'&&typeof y==='number'?x-y:sheetCollator.compare(x,y))
  }
  if(g.key!=='portfolio')return source.slice().sort(compare)
  const groups=new Map()
  for(const row of source){
    const parent=row[1].trim()
    if(!groups.has(parent))groups.set(parent,[])
    groups.get(parent).push(row)
  }
  const sorted=[],seen=new Set()
  function walk(parent,depth){
    if(depth>30)return
    for(const row of (groups.get(parent)||[]).sort(compare)){
      if(seen.has(row))continue
      seen.add(row)
      sorted.push(row)
      if(row[0].trim())walk(row[0].trim(),depth+1)
    }
  }
  walk('',0)
  return sorted.concat(source.filter(row=>!seen.has(row)))
}
function nextSort(dir){
  return dir===-1?1:dir===1?0:-1
}
function sortHint(dir){
  return dir===-1?'По возрастанию':dir===1?'Вернуть исходный порядок':'По убыванию'
}
// Preserve headers from earlier CSV and TSV exports without renaming user-defined columns.
function normalizeHeaders(grid,headers){
  if(!headers)return
  const previous={
    operations:{3:'Тип'},capital:{0:'Дата'},portfolio:{4:'Доля, %'},
    funds:{2:'Начало',3:'Взнос, ₽',4:'Отложено, ₽',5:'Добавлено'}
  }[grid.key]
  if(!previous||!headers.every((h,i)=>h===grid.headers[i]||h===previous[i]||(grid.key==='capital'&&i>0)))return
  for(const [i,name] of Object.entries(previous))if(headers[i]===name)headers[i]=grid.headers[i]
}
function tsvDraft(grid,text){
  const [headers,...rows]=parseSheet(text,'\t')
  normalizeHeaders(grid,headers)
  if(grid.key==='funds'&&headers?.length===9&&headers.every((h,i)=>h===grid.headers[i]))
    headers.push(grid.headers[9])
  if(grid.key==='portfolio'&&[12,18].includes(headers?.length)&&headers.every((h,i)=>h===grid.headers[i])){
    headers.push(...grid.headers.slice(headers.length))
    for(const row of rows){
      while(row.length<18)row.push('')
      row[18]=grid.originals.get(row[0])?.locked?'1':''
    }
  }
  const dynamic=['capital','plans'].includes(grid.key)
  if(!headers||headers[0]!==grid.headers[0]||(!dynamic&&
      (headers.length!==grid.headers.length||headers.some((h,i)=>h!==grid.headers[i])))){
    throw Error('Сохраните первую строку с заголовками и разделяйте столбцы табуляцией.')
  }
  if(headers.some(h=>!h.trim())||new Set(headers).size!==headers.length)
    throw Error('Заголовки столбцов должны быть заполнены и не повторяться.')
  for(const [index,row] of rows.entries()){
    if(row.length>headers.length)throw Error('Строка '+(index+2)+' — лишние столбцы. Проверьте табуляцию.')
    while(row.length<headers.length)row.push('')
  }
  return {...grid,headers,rows}
}

export { assetTypes, gridDate, gridNumber, gridSections, gridText, makeGrid, nextSort, normalizeHeaders, parseSheet, readGrid, sheetCollator, sheetText, sortGridRows, sortHint, tsvDraft }
