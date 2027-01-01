import {allocationRing,ringScale} from './allocation-charts.mjs'
import {arc,dot,hint,ink,wheel} from '../components/charts.mjs'
import { icon } from '../components/icons.mjs'
import { setRebalance, persistTree } from '../tree.mjs'
import { dataset } from '../state.mjs'
import { $, esc, rub, num, pct } from '../components/format.mjs'
import { portfolio } from '../domain/portfolio.mjs'
import { section, table } from '../components/layout.mjs'
import { allocationLabel } from './portfolio.mjs'
import { allocationFit, allocationTargets, recommend } from '../domain/rebalance.mjs'
import { sum } from '../domain/common.mjs'

function compareTrades(a,b){
  if((a.trade<0)!==(b.trade<0))return a.trade<0?-1:1
  return Math.abs(b.trade)-Math.abs(a.trade)
}
function rebalanceControls({deposit,allowSales=false},plan=null){
  return `<section class="calcPanel">
    <div class="calcHeading"><h2>Параметры расчёта</h2>
      <div class="row"><small id="calcState" role="status">${icon('check')} Автосохранение</small><button type="button" class="light" id="retryCalc" hidden>Повторить</button></div>
    </div>
    <form id="calc">
      <label class="calcCash">Пополнение
        <span><input type="number" inputmode="decimal" step="0.01" min="0" name="cash" required value="${deposit}" aria-label="Пополнение, ₽"><b>₽</b></span>
      </label>
      <fieldset><legend>Режим ребалансировки</legend>
        <div class="calcModes">
          <label><input type="radio" name="mode" value="buy" ${allowSales?'':'checked'}><span>Только докупка</span></label>
          <label><input type="radio" name="mode" value="sell" ${allowSales?'checked':''}><span>С продажами</span></label>
        </div>
      </fieldset>
    </form>
    ${plan?`<div class="calcTotals"><div><span>База расчёта</span><b>${rub(plan.basis)}</b><small>Портфель + пополнение</small></div><div><span>Остаток</span><b>${rub(plan.rest)}</b><small>Не распределён</small></div></div>`:''}
    <div class="calcNotes"><details><summary>Как рассчитываются сделки</summary>
      <p>Цель позиции равна стоимости портфеля с пополнением, умноженной на целевые доли всех уровней её ветки. Деньги распределяются между ветками по недобору. Закрытый замок исключает покупки и продажи, сохраняя позицию в общей стоимости.</p>
      <p>В составном активе цель общая. Покупки начинаются с самой дешёвой бумаги, продажи — с самой дорогой. Сравнивается цена одной бумаги. Для биржевых позиций учитываются целые лоты. Шаг для позиций без лотов — 0,01 ₽. Для срочных инструментов рассчитывается изменение капитала в рублях. Комиссии и налоги не учтены.</p>
    </details><small>Пополнение общее с портфелем. Заявки не отправляются.</small></div>
  </section>`
}
function recalculate(form){
  const cash=form.elements.cash
  if(!cash.validity.valid){
    $('calcState').textContent='Укажите сумму от 0 ₽ с точностью до копейки'
    $('calcState').classList.add('pending')
    return
  }
  const deposit=cash.valueAsNumber,allowSales=form.elements.mode.value==='sell'
  setRebalance(deposit,allowSales)
  const port=portfolio()
  if(port.warnings.length||port.emptyTarget)return
  const plan=recommend(port,deposit,allowSales)
  const totals=form.parentElement.querySelectorAll('.calcTotals b')
  totals[0].textContent=rub(plan.basis)
  totals[1].textContent=rub(plan.rest)
  const target=$('recommendations')
  const left=target.querySelector('.scroll')?.scrollLeft
  const after=target.querySelector('[data-allocation-phase="after"][aria-pressed="true"]')
  target.innerHTML=tradeSummary(plan.positions.filter(r=>r.trade).sort(compareTrades),plan)
  if(left&&target.querySelector('.scroll'))target.querySelector('.scroll').scrollLeft=left
  if(after)target.querySelector('[data-allocation-phase="after"]')?.click()
}
document.addEventListener('input',e=>{
  if(e.target.form?.id==='calc')recalculate(e.target.form)
})
document.addEventListener('change',e=>{
  if(e.target.form?.id==='calc'){
    if(e.target.name==='cash'&&!e.target.validity.valid)e.target.reportValidity()
    persistTree()
  }
})
document.addEventListener('click',e=>{
  if(e.target.id==='retryCalc')persistTree()
})
document.addEventListener('submit',e=>{
  if(e.target.id==='calc'){e.preventDefault();persistTree()}
})
function tradeRing(rows,label){
  const total=sum(rows,r=>Math.abs(r.trade))
  let offset=0
  const svg=rows.map(r=>{
    const fraction=Math.abs(r.trade)/total
    const tip=[r.path.join(' / '),rub(Math.abs(r.trade)/100)+' · '+pct(fraction)].join('\n')
    const segment=arc(offset,fraction,78,32,r.color,`data-trade-id="${r.targetRow.id}" ${hint(tip)}`)
    offset+=fraction
    return segment
  }).join('')
  return wheel(svg||arc(0,1,78,32,'#e9efee'),rub(total/100),label)
}
function fitSummary(plan){
  const {before,after}=allocationFit(plan)
  const change=before===null?null:Math.round((after-before)*10000)/100
  return `<div class="fitSummary"><b>Близость к цели</b>
    <div class="fitValues"><span>До сделок<strong>${pct(before)}</strong></span>${icon('right')}<span>После сделок<strong>${pct(after)}</strong></span></div>
    <div class="fitTrack"><i style="width:${100*after}%"></i><i style="width:${100*before}%"></i></div>
    <strong class="${change>0?'pos':change<0?'neg':''}">${change===null?'—':(change>0?'+':'')+num(change)+' п. п.'}</strong>
    </div>`
}
function tradeAction(r){
  const buy=r.trade>0
  const lots=Math.abs(r.lots)
  const unit=['metals','gold'].includes(r.node.kind)?'г':'шт.'
  const noun=lots%10===1&&lots%100!==11?'лот':lots%10>=2&&lots%10<=4&&!(lots%100>=12&&lots%100<=14)?'лота':'лотов'
  const detail=lots?`<small>${num(lots)} ${noun} / ${num(lots*r.node.lot)} ${unit}</small>`:''
  const label=r.manualBudget?(buy?'Увеличить':'Уменьшить'):(buy?'Купить':'Продать')
  return `<b class="${buy?'pos':'neg'}">${label}</b>${detail}`
}
const gapMoney=cents=>(cents>0?'+':'')+rub(cents===0?0:cents/100)
function tradeArrow(row,start,scale){
  const end=start+row.trade
  const pos=v=>50+44*v/scale
  const tip='До цели · '+gapMoney(-start)+'\nДо цели после сделки · '+gapMoney(-end)
  const dir=row.trade>0?1:-1
  const x=pos(start),y=pos(end)
  const head=Math.min(5,Math.abs(y-x)*.7)
  return `<svg class="tradeArrow ${dir>0?'pos':'neg'}" viewBox="0 0 100 22" role="img" aria-label="${esc(tip)}" ${hint(tip)}>
    <path d="M3 11H97" stroke="#dee8e7" stroke-width="4" stroke-linecap="round"/>
    <path d="M50 2V20" stroke="#345152" stroke-width="1.5" stroke-dasharray="3 2"/>
    <path d="M${x} 11H${y}m${-dir*head} -4L${y} 11l${-dir*head} 4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <circle cx="${x}" cy="11" r="${Math.min(3,head*.7)}" fill="currentColor"/></svg>`
}
function tradeGap(gap,amount,member){
  const value=Math.abs(gap)/100
  const ratio=amount?value/amount:null
  const sign=gap>0?'+':gap<0?'-':''
  const relative=ratio===null?'—':ratio>0&&ratio<.0001?(gap>0?'&lt;+0,01%':'&gt;-0,01%'):sign+pct(ratio)
  const tone=gap>0?'pos':gap<0?'neg':'zero'
  return `<span class="${tone}">${gapMoney(gap)}</span><small>${relative}${member?' · по группе':''}</small>`
}
function flatAllocation(targets,basis,colors){
  if(!(basis>0)||!targets.length)return ''
  const assigned=sum(targets,r=>r.target)
  const outside=targets.filter(r=>!r.target&&r.amount>0)
  const entries=after=>targets.map(r=>{
    const amount=r.amount+(after?r.trade/100:0)
    const actual=Math.max(0,amount/basis)
    const tip=[r.path.join(' / '),rub(amount),(after?'После сделок':'Факт')+' · '+pct(actual),
      'Цель · '+pct(r.target)+' ('+rub(r.goal/100)+')','До цели · '+gapMoney(r.gap-(after?r.trade:0))]
    return {goal:r.target,actual,color:colors.get(r.id),attrs:`data-trade-id="${r.id}" ${hint(tip.join('\n'))}`}
  })
  const before=entries(false),after=targets.some(r=>r.trade)?entries(true):null
  const unit=ringScale(after?[...before,...after]:before)
  const figure=(items,label)=>{
    const chart=wheel(allocationRing(items,assigned,unit),label,'и цель')
    if(!outside.length)return chart
    const amount=sum(outside,r=>Math.max(0,r.amount+(items===after?r.trade/100:0)))
    return chart+`<small class="outsideTarget">Вне целевой структуры · ${rub(amount)} (${pct(amount/basis)})</small>`
  }
  const heading='<h3>Факт и цель по позициям</h3>'
  if(!after)return `<div class="flatAllocation">${heading}${figure(before,'Факт')}</div>`
  return `<div class="flatAllocation">${heading}
    <div class="flowModes" role="group" aria-label="Сравнить позиции с целью">
      <button data-allocation-phase="before" aria-pressed="true">До сделок</button>
      <button data-allocation-phase="after" aria-pressed="false">После сделок</button>
    </div>
    <div data-allocation-view="before">${figure(before,'Факт')}</div>
    <div data-allocation-view="after" hidden>${figure(after,'Прогноз')}</div>
  </div>`
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-allocation-phase]')
  if(!button)return
  const chart=button.closest('.flatAllocation')
  for(const tab of chart.querySelectorAll('[data-allocation-phase]'))tab.setAttribute('aria-pressed',String(tab===button))
  for(const view of chart.querySelectorAll('[data-allocation-view]'))view.hidden=view.dataset.allocationView!==button.dataset.allocationPhase
})
function tradeDetails(trades,plan){
  const groups=new Map(plan.categories.map(g=>[g.id,g]))
  const targets=allocationTargets(plan).sort((a,b)=>b.target-a.target||b.amount-a.amount)
  const colors=new Map(targets.map((r,i)=>[r.id,ink(i)]))
  const rows=trades.map(r=>{
    const targetRow=r.member?groups.get(r.parent):r
    return {...r,color:colors.get(targetRow.id),targetRow}
  })
  const chart=flatAllocation(targets,plan.basis,colors)
  return {rows,chart}
}
export function compactTrades(allowSales=dataset.data.portfolio.allowSales===true){
  const port=portfolio()
  if(port.warnings.length||port.emptyTarget)return `<div class="quickDeposit"><small>Пополнение</small><strong>${rub(port.p.deposit)}</strong></div><small>Проверьте целевые доли и состав портфеля.</small>`
  const plan=recommend(port,port.p.deposit,allowSales)
  const trades=plan.positions.filter(r=>r.trade).sort(compareTrades)
  const {rows,chart}=tradeDetails(trades,plan)
  const scale=Math.max(1,...rows.map(r=>Math.abs(r.targetRow.gap)))
  const running=new Map()
  const items=rows.map(r=>{
    const t=r.targetRow,start=running.get(t)??-t.gap
    running.set(t,start+r.trade)
    return `<div class="briefTrade" data-trade-id="${t.id}">
      <span class="tradeName" translate="no">${dot(r.color)}${esc(r.node.name)}</span>
      <span>${tradeAction(r)}</span><b>${rub(Math.abs(r.trade)/100)}</b>${tradeArrow(r,start,scale)}
    </div>`
  }).join('')
  return `<div class="tradeOverview quickTrades">
    <div class="quickComparison">
      ${chart}
      <div class="quickFit">
        <div class="quickDeposit"><small>Пополнение</small><strong>${rub(port.p.deposit)}</strong></div>
        <label class="salesSwitch"><input type="checkbox" role="switch" data-preview-sales ${allowSales?'checked':''}>С продажами</label>
        ${fitSummary(plan)}
      </div>
    </div>
    <div class="briefTable">
      <div class="quickCaption">Рекомендуемые сделки <small>${rows.length}</small></div>
      ${items?`<div class="briefTrade briefHeader"><span>Актив</span><span>Действие</span><span>Сумма</span><span>Отклонение</span></div>${items}`:'<small>Нет рекомендуемых сделок</small>'}
    </div></div>`
}
// The dashboard is a preview. Only the full calculator saves the sales mode.
document.addEventListener('change',e=>{
  if(!e.target.matches('[data-preview-sales]'))return
  const panel=e.target.closest('.todayTrades')
  const after=panel.querySelector('[data-allocation-phase="after"][aria-pressed="true"]')
  const focused=document.activeElement===e.target
  const left=panel.querySelector('.briefTable').scrollLeft
  panel.querySelector('.quickTrades').outerHTML=compactTrades(e.target.checked)
  panel.querySelector('.briefTable').scrollLeft=left
  if(after)panel.querySelector('[data-allocation-phase="after"]')?.click()
  if(focused)panel.querySelector('[data-preview-sales]')?.focus({preventScroll:true})
})
export function tradeSummary(trades,plan){
  const {rows,chart}=tradeDetails(trades,plan)
  const wheels=rows.length?`<div class="tradeRings">${tradeRing(rows.filter(r=>r.trade>0),'Покупки')}${fitSummary(plan)}${tradeRing(rows.filter(r=>r.trade<0),'Продажи')}</div>`:fitSummary(plan)
  const rings=chart?`<div class="tradeOverview">${wheels}${chart}</div>`:wheels
  const info=`<details class="tradeHelp"><summary>Как читать показатели</summary>
    <p>На диаграмме «Факт и цель по позициям» длина дуги показывает целевую долю позиции во всём портфеле. При переключении меняется только толщина — выполнение цели с учётом пополнения. Пунктирное кольцо отмечает 100%. Позиции с нулевой целью вынесены под диаграмму. Их доля рассчитана от стоимости портфеля с пополнением.</p>
    <p>Близость к цели равна 100% минус сумма недоборов в процентах от стоимости портфеля с пополнением. Для обоих расчётов база одна. Нераспределённые деньги не закрывают недобор. Составной актив учитывается один раз.</p>
    <p>Стрелка идёт от отклонения перед сделкой к отклонению после неё. Центр — цель. Слева недобор, справа избыток. Шкала в рублях одинакова для всех строк. Наведите на стрелку, чтобы увидеть суммы.</p>
    <p>«До цели» и «До цели после сделки» показывают разницу между целью и стоимостью позиции до и после рекомендованных сделок. Плюс означает недобор, минус — избыток. Проценты считаются от текущей стоимости позиции. Для составного актива оба значения относятся ко всей группе. При нулевой стоимости процент не рассчитывается.</p></details>`
  if(!rows.length)return rings+'<p>При этом бюджете и целевых долях доступных сделок нет.</p>'+info
  const scale=Math.max(1,...rows.map(r=>Math.abs(r.targetRow.gap)))
  const running=new Map()
  const cells=rows.map(r=>{
    const t=r.targetRow
    const start=running.get(t)??-t.gap
    running.set(t,start+r.trade)
    const remaining=t.gap-t.trade
    const path=(r.locked?icon('lock')+' ':'')+esc(r.node.name)
    const name=`<span class="tradeName" data-trade-id="${r.targetRow.id}">${dot(r.color)}${path}</span><small>${esc(r.path.slice(0,-1).join(' / '))}</small>`
    const current=`<b class="${t.gap>0?'pos':t.gap<0?'neg':''}">${rub(r.amount)}</b>`
    return [name,tradeArrow(r,start,scale),tradeAction(r),tradeGap(t.gap,t.amount,r.member),
      rub(Math.abs(r.trade)/100),tradeGap(remaining,t.amount,r.member),current]
  })
  return rings+`<div class="tradeTable">${table(['Позиция','Отклонение','Действие','До цели','Сумма сделки','До цели после сделки','Текущая позиция'],cells)}</div>`+info
}
function rebalance(){
  const port=portfolio()
  const controls=()=>rebalanceControls(port.p)
  if(port.warnings.length)return controls()+section('Проверьте целевые доли',
    '<p>Для расчёта сумма долей в каждой группе должна быть 100%. Введённые значения сохранены.</p>'+
    port.warnings.map(group=>'<div class="line"><b>'+esc(group.name)+'</b>'+allocationLabel(group)+'</div>').join('')+
    '<button data-index="6">Открыть портфель</button>')
  if(port.emptyTarget)return controls()+section('Нужны позиции для расчёта','<p>Добавьте активы в пустые категории с ненулевой целью.</p><button data-index="6">Открыть портфель</button>')
  const plan=recommend(port,dataset.data.portfolio.deposit,dataset.data.portfolio.allowSales===true)
  const trades=plan.positions.filter(r=>r.trade).sort(compareTrades)
  return rebalanceControls(dataset.data.portfolio,plan)+
    section('Рекомендуемые сделки','<div id="recommendations">'+tradeSummary(trades,plan)+'</div>')
}

export { compareTrades, rebalance, rebalanceControls }

for(const event of ['pointerover','pointerout'])document.addEventListener(event,e=>{
  const item=e.target.closest('.tradeTable tr,.tradeOverview [data-trade-id]')
  if(!item||item.contains(e.relatedTarget))return
  const key=item.dataset.tradeId??item.querySelector('[data-trade-id]')?.dataset.tradeId
  if(!key)return
  for(const node of item.closest('section').querySelectorAll('[data-trade-id]')){
    if(node.dataset.tradeId===key)(node.closest('tr')||node).classList.toggle('tradeFocus',event==='pointerover')
  }
})
