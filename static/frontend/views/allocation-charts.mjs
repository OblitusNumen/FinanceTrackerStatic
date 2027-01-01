import {icon} from '../components/icons.mjs'
import {esc,pct,rub} from '../components/format.mjs'
import {dot,hint} from '../components/charts.mjs'
const share=x=>Number.isFinite(x)?Math.max(0,Math.min(x,1)):0
export function portfolioTrail(nodes,current,action){
  const path=[]
  for(let r=current;r;r=nodes.get(r.parent))path.unshift(r)
  const crumb=(id,label)=>`<button type="button" data-${action}="${id}"${id===(current?.id??'')?' aria-current="location"':''}>${esc(label)}</button>`
  const back=current?`<button type="button" class="sunBack" data-${action}="${current.parent}">${icon('back')} Назад</button>`:''
  return `<div class="sunCrumbs">${back}${crumb('','Портфель')}${path.map(r=>icon('right')+crumb(r.id,r.node.name)).join('')}</div>`
}
export function portfolioHue(row){
  const index=Number(row.id.split('.').at(-1))
  return [164,213,39,275,346,97,190,19,244,312][index]??Math.round(index*137.5)%360
}
const portfolioColor=row=>`hsl(${portfolioHue(row)} 53% 39%)`
export function portfolioLegend(rows,action,lockButton,editButton){
  const items=rows.map(r=>{
    const tag=r.node.children||editButton?'button':'div'
    const link=r.node.children?` type="button" data-${action}="${r.id}"`:editButton?` type="button" data-tree="edit" data-path="${r.id}"`:''
    const marker=r.node.children?icon('right'):''
    return `<div class="legendLine">${lockButton?.(r)??''}<${tag} class="targetEntry"${link}>
      <span translate="no">${dot(portfolioColor(r))}${esc(r.node.name)}${marker}</span><small>${rub(r.amount)}</small>
      <b>${pct(share(r.actual))}</b><span>${r.member?'—':pct(r.node.weight)}</span></${tag}>${editButton?.(r)??''}</div>`
  }).join('')
  return `<div class="portfolioLegend"><div class="sunRows"><div class="targetEntry targetLabels"><span>Позиция</span><small>Стоимость</small><span>Доля</span><span>Цель</span></div>
    ${items||'<small>В группе нет позиций</small>'}</div></div>`
}
export function sunSector(start,end,inner,outer,center=300){
  const point=(r,t)=>[center+r*Math.sin(t),center-r*Math.cos(t)].join(' ')
  // Two arcs per edge allow a single child to cover the full circle.
  const mid=(start+end)/2
  const edge=(r,t,dir)=>' A '+r+' '+r+' 0 0 '+dir+' '+point(r,t)
  return 'M '+point(outer,start)+edge(outer,mid,1)+edge(outer,end,1)+
    ' L '+point(inner,end)+edge(inner,mid,0)+edge(inner,start,0)+' Z'
}
const goalOf=r=>r.member?0:share(r.node.weight)
const fulfillment=e=>e.goal?e.actual/e.goal:0
export const ringScale=entries=>55/Math.max(1,...entries.map(fulfillment))
function entriesFor(rows,action,label){
  return rows.map(r=>{
    const goal=goalOf(r),actual=share(r.actual)
    const color=portfolioColor(r)
    const tip=[r.node.name,rub(r.amount),label+' · '+pct(actual)]
    if(!r.member)tip.push('Цель · '+pct(goal))
    if(goal)tip.push('Выполнение · '+pct(actual/goal))
    const attrs=hint(tip.join('\n'))+(r.node.children?' data-'+action+'="'+r.id+'"':'')
    return {r,goal,actual,attrs,color}
  })
}
export function allocationRing(entries,assigned,unit){
  const inner=assigned?41:48
  const turn=2*Math.PI
  let start=0,svg='',lines=''
  for(const {goal,actual,attrs,color} of entries){
    const part=assigned?goal/Math.max(1,assigned):actual
    if(!part)continue
    const end=start+turn*part
    const width=assigned?unit*actual/goal:44
    const segment=(w,fill)=>`<path d="${sunSector(start,end,inner,inner+w,100)}" fill="${fill}"/>`
    // Leave the unfilled part of a target clickable without shading it.
    const hit=assigned&&width<unit?segment(unit,'transparent'):''
    svg+=`<g ${attrs}>${hit}${width?segment(width,color):''}</g>`
    if(part<1){
      const point=r=>[100+r*Math.sin(start),100-r*Math.cos(start)].join(' ')
      lines+='M '+point(inner-1)+' L '+point(97)+' '
    }
    start=end
  }
  if(!svg)return `<path d="${sunSector(0,turn,48,92,100)}" fill="#edf1f1"/>`
  // Stroke shared boundaries once, after all fills, to keep both edges parallel.
  if(lines)svg+=`<path class="targetDividers" d="${lines}" fill="none" stroke="white" stroke-width="1.5" vector-effect="non-scaling-stroke" pointer-events="none"/>`
  if(assigned)svg+=`<circle class="targetGuide" cx="100" cy="100" r="${inner+unit}" fill="none" stroke="#1b3741" stroke-width="1.15" stroke-dasharray="3 2" pointer-events="none"/>`
  return svg
}
export function portfolioCenter(current,content){
  return current
    ?`<button class="sunCenter" data-sun="${current.parent}">${content}<span>${icon('back')} Назад</span></button>`
    :`<div class="sunCenter">${content}</div>`
}
export function targetFigure(port,parent,rows){
  const amount=parent?.amount??port.total
  const entries=entriesFor(rows,'sun','Факт')
  const assigned=entries.reduce((s,e)=>s+e.goal,0)
  const svg=allocationRing(entries,assigned,ringScale(entries))
  const note=assigned?'Дуга — целевая доля. Толщина — выполнение цели. Пунктир — 100%.':
    parent?.node.compound?'Длина дуги показывает долю бумаги в составном активе.':'Цели не заданы. Показаны фактические доли.'
  const omitted=assigned&&entries.some(e=>!e.goal)?'<small>Позиции с нулевой целью видны только в списке.</small>':''
  const center=`<b>${rub(amount)}</b><small>${parent?pct(amount/port.total)+' портфеля':'Портфель'}</small>`
  return `<div class="sunFigure"><div class="vizWheel"><svg viewBox="0 0 200 200">${svg}</svg>${portfolioCenter(parent,center)}</div>
    <div class="sunNote"><small>${note}</small>${omitted}</div></div>`
}
