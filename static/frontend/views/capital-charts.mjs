import {ui} from '../state.mjs'
import {capitalGroups} from '../domain/capital.mjs'
import {icon} from '../components/icons.mjs'
import {reportDate,today} from '../domain/periods.mjs'
import {pct,rub,signed} from '../components/format.mjs'
import {arc,deductionBand,ink,legend,hint,wheel,panel} from '../components/charts.mjs'

const debtInk=i=>['#b95b65','#d68b55','#996284','#b67a79'][i]??ink(i)
const groupsFor=(groups,metric)=>groups.map((g,i)=>({...g,i,sign:g.rules[metric]}))
  .filter(g=>metric===0?g.sign>0:g.sign!==0)
  .map((g,j)=>({...g,color:metric===0?ink(g.i):debtInk(j)}))
function separators(edges,inner,width,outer){
  if(edges.length<2)return ''
  return edges.map((start,i)=>{
    const prev=edges[i-1]??edges.at(-1)-1,next=edges[i+1]??edges[0]+1
    // Keep thin slices visible even when two dividers are very close.
    const stroke=Math.min(width,Math.PI*inner*Math.min(start-prev,next-start))
    return `<path d="M100 ${100-inner}V${100-outer}" transform="rotate(${start*360} 100 100)" stroke="white" stroke-width="${stroke}" pointer-events="none"/>`
  }).join('')
}
function structure(groups,row,deductions=null){
  const list=groups.map(g=>({...g,value:g.sign*row.amounts[g.i]})).sort((a,b)=>b.value-a.value)
  const total=deductions?row.total:row.debts
  const boundary=deductions?70:80
  const outer=deductions?85:98.5
  const groupArc=(start,part,color,attrs)=>arc(start,part,(boundary+52)/2,boundary-54,color,attrs)
  const itemArc=(start,part,color,attrs)=>arc(start,part,(outer+boundary+1)/2,outer-boundary-1,color,attrs)
  const positive=list.reduce((s,g)=>s+Math.max(0,g.value),0)
  let svg='',offset=0
  const groupEdges=[],itemEdges=[]
  for(const g of list){
    if(g.value<=0)continue
    const share=g.value/positive
    const items=g.items.map(k=>[k,Object.hasOwn(row.row,k)?row.row[k]*g.sign:0]).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1])
    const subtotal=items.reduce((s,item)=>s+item[1],0)
    groupEdges.push(offset)
    svg+=groupArc(offset,share,g.color,hint(g.name+' · '+rub(g.value)+' · '+pct(share)))
    items.forEach(([name,v],j)=>{
      const tint='color-mix(in srgb, '+g.color+' '+(95-50*j/items.length)+'%, white)'
      const part=share*v/subtotal
      itemEdges.push(offset)
      svg+=itemArc(offset,part,tint,hint(g.name+' / '+name+' · '+rub(v)+' · '+pct(part)))
      offset+=part
    })
  }
  if(!svg)svg=groupArc(0,1,'#edf1f1')+itemArc(0,1,'#f3f5f5')
  svg+=separators(itemEdges,boundary+1,1.3,outer)+separators(groupEdges,53,3,outer)
  if(deductions)svg+=deductionBand(total,deductions)
  return `<div class="capitalWheel">${wheel(svg,rub(total),deductions?'Чистые активы':'Долги',deductions&&total<0)}</div>`
}
function waterfall(prev,row){
  if(!prev)return '<p>Это первый снимок. Выберите более позднюю дату для сравнения.</p>'
  const labels=[reportDate(prev.date),'Операционный поток','Поток от капитала','Переоценка',reportDate(row.date)]
  const vals=[prev.total,row.net,row.capitalFlow,row.revaluation,row.total]
  const steps=[prev.total,prev.total+row.net,prev.total+row.net+row.capitalFlow,row.total,row.total]
  const min=Math.min(...steps),max=Math.max(...steps),pad=(max-min||Math.abs(min)||1)*.18
  const y=v=>100*(v-min+pad)/(max-min+2*pad)
  return '<div class="vizFalls">'+steps.map((v,i)=>{
    const total=i===0||i===4
    const bottom=total?0:Math.min(y(v),y(steps[i-1]))
    const height=total?y(v):Math.abs(y(v)-y(steps[i-1]))
    return `<div><b>${total?rub(v):signed(vals[i])}</b><div><i style="--base:${bottom}%;--size:${height}%;background:${total?'#476a94':vals[i]>=0?'#268675':'#bf5b5e'}"></i>${i===4?'':'<em style="bottom:'+y(v)+'%"></em>'}</div><small>${labels[i]}</small></div>`
  }).join('')+'</div><small>Шкала увеличена до диапазона изменений. <span class="fallConnectors">Пунктир отмечает промежуточный капитал после каждого шага.</span></small>'
}
function stacked(assets,debts,rows,selected,focus){
  const series=[...assets,...debts.map(g=>({...g,sign:-g.sign}))]
  const values=rows.map(r=>series.map(g=>g.sign*r.amounts[g.i]))
  const max=Math.max(0,...values.map(v=>v.reduce((s,x)=>s+Math.max(0,x),0)))
  const min=Math.min(0,...values.map(v=>v.reduce((s,x)=>s+Math.min(0,x),0)))
  const scale=100/(max-min||1)
  const key=series.filter((g,i)=>values.some(v=>v[i])).map(g=>[g.name,g.color])
  return legend(key)+'<div class="vizStacks">'+rows.map((r,index)=>{
    const tip=[reportDate(r.date)+' · капитал '+rub(r.total),'Долги · '+rub(r.debts)]
    let up=0,down=0
    const bars=values[index].map((v,i)=>{
      if(!v)return ''
      const g=series[i]
      tip.push(g.name+' · '+rub(r.amounts[g.i]))
      const bottom=v>0?up:down+v
      if(v>0)up+=v
      else down+=v
      return `<i style="bottom:${(bottom-min)*scale}%;height:${Math.abs(v)*scale}%;background:${g.color}"></i>`
    }).join('')
    return `<button data-snap-choice="${r.date}" aria-pressed="${r===selected}" ${hint(tip.join('\n'))}>
      <span>${bars}<em style="bottom:${-min*scale}%"></em></span><small>${reportDate(r.date)}${r.date>focus.date?' · будущий':''}</small></button>`
  }).join('')+'</div><small>Долги показаны ниже нуля. Выберите столбец, чтобы обновить диаграммы за эту дату.</small>'
}
function checkHistory(rows){
  const periods=rows.slice(1).filter(x=>x.date<=today).reverse()
  const groups=[
    ['mismatch','Расхождения',periods.filter(x=>x.check&&!x.check.error&&x.check.delta!==0)],
    ['invalid','Ошибки формул',periods.filter(x=>x.check?.error)],
    ['missing','Незаполненные сверки',periods.filter(x=>!x.check)]
  ].filter(([, ,items])=>items.length)
  if(!groups.length)return ''
  const missingOnly=groups[0][0]==='missing'
  return `<button type="button" class="checkHistory${missingOnly?' pending':''}" aria-haspopup="dialog" aria-controls="checkDialog">
    ${icon(missingOnly?'edit':'warn')}<span>Сверка переоценки<small>${groups.map(([,label,items])=>`<span>${label} · ${items.length}</span>`).join('')}</small></span>${icon('right')}
  </button>
  <dialog id="checkDialog" aria-labelledby="checkTitle">
    <div class="checkTitle"><h2 id="checkTitle">Сверка переоценки</h2><button type="button" id="closeChecks" aria-label="Закрыть">${icon('close')}</button></div>
    ${groups.map(([kind,label,items])=>`<div class="checkGroup ${kind}"><h4>${label} · ${items.length}</h4>
      ${items.map(({date,check})=>`<button type="button" data-open-check="${date}">
        <time datetime="${date}">${reportDate(date)}</time>
        <span>${!check?'Ввести формулу':check.error?'Ошибка формулы':check.reason}</span>
        <b>${kind==='mismatch'?(check.delta>0?'+':'')+rub(check.delta):''}</b>${icon('edit')}</button>`).join('')}
    </div>`).join('')}
  </dialog>`
}
export function capitalCharts(rows,focus){
  const row=rows.find(x=>x.date===ui.chartSnapshot)||focus
  const index=rows.indexOf(row),groups=capitalGroups()
  const assets=groupsFor(groups,0),debts=groupsFor(groups,3)
  // Use the same signed contributions as the snapshot, including custom groups.
  const deductions={name:'Долги',value:groups.reduce((sum,g,i)=>sum+Math.max(0,-g.rules[0]*row.amounts[i]),0)}
  const choice='<select aria-label="Снимок для диаграмм" id="chartSnapshot">'+rows.slice().reverse().map(x=>`<option value="${x.date}" ${x===row?'selected':''}>${reportDate(x.date)}${x.date>focus.date?' · будущий':''}</option>`).join('')+'</select>'
  return panel('capital',[['Общий капитал · '+rub(row.total),()=>`
    <div class="capitalFigures">${[['Финансовый капитал',row.financial],['Свободные средства',row.liquid],['Всего долгов',row.debts]].map(([label,v])=>`<div><small>${label}</small><b class="${v<0?'neg':''}">${rub(v)}</b></div>`).join('')}</div>
    <div class="capitalTop">
      <div class="capitalChange"><div class="changeHeader"><h3>Изменение капитала</h3>${checkHistory(rows)}</div>${waterfall(rows[index-1],row)}</div>
      <div class="capitalRings"><h3>Структура капитала и долгов</h3>
        ${structure(assets,row,deductions)}${structure(debts,row)}
        <small>Активы показаны по группам и статьям. Красная дуга снаружи показывает долю долгов в активах.</small>
      </div>
    </div>
    <div class="capitalHistory"><h3>История структуры</h3>${stacked(assets,debts,rows,row,focus)}</div>`
  ]],choice,{foldable:false,rebuild:()=>capitalCharts(rows,focus)})
}
