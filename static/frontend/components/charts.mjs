import {icon} from './icons.mjs'
import {esc,num,pct,rub} from './format.mjs'
import {ui} from '../state.mjs'

export const palette=['#228571','#6284bf','#de9456','#9076ba','#4ba3ac','#cd7382','#8aab5e','#b0815a']
export const ink=i=>palette[i]??('hsl('+Math.round(i*137.5%360)+' 42% 52%)')
export const dot=color=>`<i class="vizDot" style="background:${color}"></i>`
export const legend=items=>`<div class="vizKey">${items.map(([name,color])=>`<span>${dot(color)}${esc(name)}</span>`).join('')}</div>`
const panels=new Map()
export function clearPanels(){panels.clear()}
export function repaintPanel(id){
  const node=document.querySelector('[data-panel="'+id+'"]')
  if(!node||!panels.has(id))return
  const left=node.querySelector('.vizStacks')?.scrollLeft
  node.outerHTML=panels.get(id)()
  if(id==='capital')alignSnapshot(left)
}
export function alignSnapshot(left){
  const stack=document.querySelector('.vizStacks')
  if(stack){
    stack.scrollLeft=left??stack.scrollWidth
    const active=stack.querySelector('[aria-pressed=true]')
    if(active){
      const bounds=stack.getBoundingClientRect(),bar=active.getBoundingClientRect()
      stack.scrollLeft+=Math.min(0,bar.left-bounds.left)+Math.max(0,bar.right-bounds.right)
    }
  }
}
export function panel(id,items,extra='',{foldable=true,rebuild=()=>panel(id,items,extra,{foldable})}={}){
  panels.set(id,rebuild)
  const selected=items[ui.charts[id]]?ui.charts[id]:0
  const heading=items.length===1?`<strong>${esc(items[0][0])}</strong>`:
    `<div class="flowModes">${items.map(([name],i)=>`<button data-chart="${id}" data-tab="${i}" aria-pressed="${selected===i}">${name}</button>`).join('')}</div>`
  const folded=foldable&&ui.foldedCharts[id]
  const toggle=foldable?`<button class="vizFold" data-chart="${id}" aria-expanded="${!folded}" aria-label="${folded?'Развернуть':'Свернуть'} диаграммы">${icon(folded?'unfold':'fold')}</button>`:''
  return `<section class="vizPanel" data-panel="${id}"><div class="vizHead">${heading}${extra}${toggle}</div>
    ${folded?'':'<div class="vizBody">'+items[selected][1]()+'</div>'}</section>`
}
export const hint=text=>`data-vhint="${esc(text)}"`
export function arc(start,part,radius,width,color,attrs=''){
  if(!(part>0))return ''
  const size=Math.min(1,part)*100
  return `<circle cx="100" cy="100" r="${radius}" fill="none" stroke="${color}" stroke-width="${width}" pathLength="100" stroke-dasharray="${size} ${100-size}" stroke-dashoffset="${-100*start}" transform="rotate(-90 100 100)" ${attrs}/>`
}
export function wheel(svg,center,sub,deficit=false){
  return `<div class="vizWheel"><svg viewBox="0 0 200 200">${svg}</svg><div><b${deficit?' class="neg"':''}>${center}</b><small>${deficit?'Дефицит':sub}</small></div></div>`
}
// A single deduction runs counterclockwise from noon, capped at a full turn.
export function deductionBand(net,{value,name,action=''}) {
  if(!(value>0))return ''
  const share=value/(Math.max(0,net)+value)
  const svg=arc(1-share,share,93,11,'#bd515d',hint(name+' · '+rub(-value))+' '+action)
  return `<g class="deductionBand">${svg}</g>`
}
// Negative net spending (more refunds than purchases) stays visible in the list.
export function ring(title,rows,total,{budget=null,pace=null,center=rub(total),sub='Всего',action,deductions,compact=false}={}){
  const entries=rows.filter(x=>x[1]!==0).sort((a,b)=>b[1]-a[1])
  const positive=entries.reduce((s,[,v])=>s+Math.max(0,v),0)
  const base=Math.max(positive,budget||0,1e-10)
  const radius=deductions?72:77
  let svg=arc(0,1,radius,24,'#edf1f1'),offset=0
  const lines=entries.map(([name,v,color],i)=>{
    color=color||ink(i)
    const share=Math.max(0,v)/base
    const text=name+' · '+rub(v)+(v>0?' · '+pct(share):'')
    const attrs=hint(text)+(action?' '+action(name):'')
    svg+=arc(offset,share,radius,24,color,attrs)
    offset+=share
    const tag=action?'button':'div'
    return `<${tag} class="vizEntry" ${attrs}>${dot(color)}<span>${esc(name)}</span><b>${rub(v)}</b></${tag}>`
  })
  let legend=`<div class="vizEntries">${lines.join('')||'<small>Нет операций за период</small>'}</div>`
  if(deductions){
    svg+=deductionBand(total,deductions)
    const {value,name,action}=deductions
    const cost=`<button class="vizEntry vizDeduction" ${action}>${dot('#bd515d')}<span>${esc(name)}</span><b class="${value?'neg':''}">${rub(value?-value:0)}</b></button>`
    legend=`<div class="capitalFlowLegend">${lines.length?legend:''}${cost}</div>`
  }
  if(budget>0&&total>budget)svg+=arc(0,(total-budget)/budget,95,6,'#c34b55',hint('Перерасход · '+rub(total-budget)))
  if(pace!=null&&budget>0)svg+=`<path d="M100 6v32" transform="rotate(${pace*360} 100 100)" stroke="#223743" stroke-width="3" ${hint('Прошло '+pct(pace)+' месяца')}/>`
  if(compact)return wheel(svg,center,sub)
  return `<div class="vizRing"><h3>${title}</h3>${wheel(svg,center,sub,deductions&&total<0)}${legend}
    ${entries.some(x=>x[1]<0)?'<small>Отрицательные суммы учтены в итоге. Секторы показывают положительные суммы.</small>':''}</div>`
}
export function spark(values,title,id,target){
  const valid=values.filter(Number.isFinite)
  if(valid.length<2)return ''
  const lo=Math.min(...valid),hi=Math.max(...valid)
  const savings=id==='savings',coverage=id==='coverage'
  const level=savings?target:coverage?1:0
  const thresholds=level>0?[0,level]:[0]
  const tone=v=>v<0?'negative':v>=level?'positive':savings?'below':'partial'
  const x=i=>2+86*i/(values.length-1)
  const y=v=>hi===lo?12:21-18*(v-lo)/(hi-lo)
  const paths=[]
  for(let i=1;i<values.length;i++){
    const a=values[i-1],b=values[i]
    if(!Number.isFinite(a)||!Number.isFinite(b))continue
    // Split each segment at every crossed level, in travel order.
    const cuts=thresholds.filter(t=>t>Math.min(a,b)&&t<Math.max(a,b))
    if(b<a)cuts.reverse()
    let start=a
    for(const end of [...cuts,b]){
      const color=tone((start+end)/2)
      const point=v=>x(i-1+(v-a)/(b-a))+' '+y(v)
      const from=a===b?x(i-1)+' '+y(a):point(start)
      const to=a===b?x(i)+' '+y(b):point(end)
      const last=paths.at(-1)
      if(last?.color===color&&last.to===from){
        last.d+='L'+to
        last.to=to
      }else paths.push({color,d:'M'+from+'L'+to,to})
      start=end
    }
  }
  if(!paths.length)return ''
  const label=title+' · '+(savings?'Цель '+pct(target):coverage?'Полное покрытие 100%':'Порог 0 ₽')
  return `<svg class="vizSpark" viewBox="0 0 90 24" ${hint(label)} aria-label="${esc(label)}" stroke-width="2" fill="none" stroke-linejoin="round">${paths.map(p=>`<path d="${p.d}" stroke="var(--spark-${p.color})"/>`).join('')}</svg>`
}
// Clip both shades to the area between income and zero. The expense line
// splits that area at its exact intersections, including between months.
function coverageBands(income,expenses,dx,y){
  const point=(i,value)=>dx*(i+.5)+'% '+value+'%'
  let html='',start=0
  for(let i=0;i<=income.length;i++){
    if(Number.isFinite(income[i])&&Number.isFinite(expenses[i]))continue
    if(i-start>1){
      const polygon=(values,edge)=>[point(start,edge),
        ...values.slice(start,i).map((v,j)=>point(start+j,y(v))),point(i-1,edge)].join(',')
      html+=`<div class="coverageArea" aria-hidden="true" style="clip-path:polygon(${polygon(income,y(0))})">
        <div class="chartHatch bad" style="clip-path:polygon(${polygon(expenses,100)})"></div>
        <div class="chartHatch good" style="clip-path:polygon(${polygon(expenses,0)})"></div></div>`
    }
    start=i+1
  }
  return html
}
// Clip a CSS pattern in chart coordinates so its pitch stays constant in pixels.
function hatchBands(series,dx,y){
  const layers=[]
  for(const line of series){
    if(line.hatchAgainst==null)continue
    const base=series[line.hatchAgainst].values
    if(line.fillToZero){
      layers.push(coverageBands(line.values,base,dx,y))
      continue
    }
    const point=(i,value)=>dx*(i+.5)+'% '+y(value)+'%' 
    let side,top=[],bottom=[]
    function flush(){
      if(top.length>1){
        const tone=(side>0)!==!!line.lowerBetter?'good':'bad'
        const points=top.concat(bottom.reverse()).join(',')
        layers.push(`<div aria-hidden="true" class="chartHatch ${tone}${line.forecast?' forecast':''}" style="clip-path:polygon(${points})"></div>`)
      }
      top=[];bottom=[]
    }
    function segment(i,a,b,j,c,d){
      const sign=Math.sign(a-b)||Math.sign(c-d)
      if(!sign){flush();return}
      if(sign!==side)flush()
      side=sign
      if(!top.length){top.push(point(i,a));bottom.push(point(i,b))}
      top.push(point(j,c));bottom.push(point(j,d))
    }
    for(let i=1;i<line.values.length;i++){
      const a=line.values[i-1],b=base[i-1],c=line.values[i],d=base[i]
      if(![a,b,c,d].every(Number.isFinite)){flush();continue}
      if((a-b)*(c-d)<0){
        const fraction=(a-b)/((a-b)-(c-d))
        const x=i-1+fraction,v=a+(c-a)*fraction
        segment(i-1,a,b,x,v,v)
        segment(x,v,v,i,c,d)
      }else segment(i-1,a,b,i,c,d)
    }
    flush()
  }
  return layers.join('')
}
export function plot(labels,series,format=rub){
  if(!labels.length)return '<p>Нет данных за период</p>'
  const vals=series.flatMap(x=>x.values).filter(Number.isFinite)
  const lo=Math.min(0,...vals),hi=Math.max(0,...vals)||(!lo?1:0)
  const y=v=>100*(hi-v)/(hi-lo),dx=100/labels.length
  const paths=series.map(({values,color,bar,dashed})=>{
    if(bar)return values.map((v,i)=>!Number.isFinite(v)?'':`<rect x="${dx*(i+.22)}" y="${y(Math.max(0,v))}" width="${dx*.56}" height="${Math.abs(y(0)-y(v))}" fill="${color}"/>`).join('')
    const d=values.map((v,i)=>Number.isFinite(v)?(Number.isFinite(values[i-1])?'L':'M')+dx*(i+.5)+' '+y(v):'').join('')
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.6" vector-effect="non-scaling-stroke" ${dashed?'stroke-dasharray="5 4"':''}/>`
  }).join('')
  const ticks=count=>new Set(Array.from({length:Math.min(count,labels.length)},(_,i)=>
    Math.round(i*(labels.length-1)/Math.max(1,Math.min(count,labels.length)-1))))
  const wide=ticks(7),medium=ticks(4),narrow=ticks(2)
  const marks=[...new Set([lo,hi,(lo+hi)/2,0])].sort((a,b)=>a-b).filter(v=>v===0||Math.abs(y(v)-y(0))>9)
  return legend(series.map(s=>[s.name,s.color]))+`<div class="vizPlot">${marks.map(v=>`<div class="vizTick" style="top:${y(v)}%"><small>${format(Math.round(v*10000)/10000)}</small></div>`).join('')}
    ${hatchBands(series,dx,y)}<svg viewBox="0 0 100 100" preserveAspectRatio="none">${paths}</svg>
    ${labels.map((label,i)=>{
      const text=[label,...series.map(s=>s.name+' · '+(Number.isFinite(s.values[i])?format(s.values[i]):'—'))].join('\n')
      const points=series.map(s=>s.bar||s.dashed||!Number.isFinite(s.values[i])?'':`<i style="top:${y(s.values[i])}%;background:${s.color}"></i>`).join('')
      return `<div class="vizHit" tabindex="0" style="left:${dx*i}%;width:${dx}%" ${hint(text)}>${points}${wide.has(i)||medium.has(i)?'<small class="'+(narrow.has(i)?'edge':medium.has(i)?(wide.has(i)?'both':'medium'):'wide')+'">'+esc(label)+'</small>':''}</div>`
    }).join('')}</div>`
}
