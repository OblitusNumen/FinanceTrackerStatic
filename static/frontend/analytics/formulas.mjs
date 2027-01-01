// Formulas reference built-in series only. A missing input produces a gap.
function compileMetric(expression,base,{allowConstant=false}={}){
  if(typeof expression!=='string'||expression.length>1000)throw Error('Формула должна быть короче 1000 символов')
  const parts=expression.match(/\[(?:[^\]]|\]\])+\]|\d+(?:[.,]\d+)?|[^\s]/g)||[]
  const deps=new Set()
  let pos=0
  function atom(){
    const t=parts[pos++]
    if(t==='('){
      const inner=parse(1)
      if(parts[pos++]!==')')throw Error('Ожидается закрывающая скобка')
      return inner
    }
    if(t==='-'||t==='+'){
      const arg=atom()
      return row=>t==='-'?-arg(row):arg(row)
    }
    if(t?.startsWith('[')&&t.endsWith(']')){
      const id=t.slice(1,-1).replaceAll(']]',']')
      deps.add(id)
      const input=base.get(id)
      return row=>input?.read(row)??NaN
    }
    if(!/^\d/.test(t))throw Error('Укажите показатель, число или скобки')
    const value=Number(t.replace(',','.'))
    return ()=>value
  }
  function parse(min){
    let left=atom()
    while(pos<parts.length){
      const op=parts[pos],level=['+','-'].includes(op)?1:['*','/'].includes(op)?2:0
      if(level<min)break
      pos++
      const a=left,b=parse(level+1)
      left=row=>{
        const x=a(row),y=b(row)
        if(!Number.isFinite(x)||!Number.isFinite(y))return NaN
        return op==='+'?x+y:op==='-'?x-y:op==='*'?x*y:y===0?NaN:x/y
      }
    }
    return left
  }
  const read=parse(1)
  if(pos!==parts.length||(!allowConstant&&!deps.size))throw Error('Проверьте формулу и добавьте хотя бы один показатель')
  return {read,deps:[...deps]}
}
function checkMetricData(source){
  for(const key of ['favorites','formulas','metricSets']){
    if(key in source&&!Array.isArray(source[key]))throw Error('Ожидается список в '+key)
  }
  const text=s=>typeof s==='string'&&s.trim()
  if(source.favorites?.some(id=>!text(id)))throw Error('Укажите код избранного показателя')
  for(const list of [source.formulas||[],source.metricSets||[]]){
    if(list.some(x=>!text(x?.name))||new Set(list.map(x=>x.name)).size!==list.length)throw Error('Названия должны быть заполнены и уникальны')
  }
  for(const f of source.formulas||[]){
    if(!['₽','%'].includes(f.unit))throw Error('Допустимые единицы — ₽ и %')
    compileMetric(f.expression,new Map())
  }
  for(const set of source.metricSets||[]){
    if(!Array.isArray(set.lines)||!set.lines.length||set.lines.some(l=>!text(l?.id)||!Array.isArray(l.fits)||l.fits.some(k=>!['mean','exp','linear'].includes(k)))||
      new Set(set.lines.map(l=>l.id)).size!==set.lines.length||set.lines.filter(l=>l.main).length>1)throw Error('Проверьте ряды набора «'+set.name+'»')
  }
}

export { checkMetricData, compileMetric }

// Formula names are also series identifiers. Update references in the same save.
export function changeFormula(data,previous,formula){
  const next={...data,formulas:[...(data.formulas??[])]}
  const detached=[]
  if(!previous)next.formulas.push(formula)
  else{
    const index=next.formulas.indexOf(previous)
    if(index<0)throw Error('Показатель уже изменён. Откройте его заново.')
    next.formulas.splice(index,1,...(formula?[formula]:[]))
    const old='formula:'+previous.name,id=formula&&'formula:'+formula.name
    if(data.favorites)next.favorites=[...new Set(data.favorites.map(k=>k===old?id:k).filter(Boolean))]
    if(data.metricSets)next.metricSets=data.metricSets.flatMap(set=>{
      if(!set.lines.some(l=>l.id===old))return [set]
      if(formula&&(previous.unit===formula.unit||set.lines.length===1)){
        return [{...set,lines:set.lines.map(l=>l.id===old?{...l,id}:l)}]
      }
      detached.push(set.name)
      const lines=set.lines.filter(l=>l.id!==old)
      if(!lines.length)return []
      if(!lines.some(l=>l.main))lines[0]={...lines[0],main:true}
      return [{...set,lines}]
    })
  }
  checkMetricData(next)
  return {next,detached}
}
