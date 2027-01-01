import { nextSort, sheetCollator, sortHint } from '../storage/grid.mjs'
import { icon } from './icons.mjs'
import { esc } from './format.mjs'
import { captureListPosition } from './scroll.mjs'
import { render } from '../render.mjs'

// Sort view models, retaining the original row index for edit and delete actions.
const reportOrder=new Map([
  ['tree',{index:2,dir:-1}],
  ['goals',{index:6,dir:-1}],
  ['archive',{index:1,dir:-1}]
])
function reportCompare(a,b,direction){
  const blank=v=>v==null||v===''||v==='—'||(typeof v==='number'&&!Number.isFinite(v))
  if(blank(a)||blank(b))return Number(blank(a))-Number(blank(b))
  return direction*(typeof a==='number'&&typeof b==='number'?a-b:sheetCollator.compare(a,b))
}
function sortHeading(id,index,text){
  if(!text)return ''
  const order=reportOrder.get(id)
  const dir=order?.index===index?order.dir:0
  const label=sortHint(dir)
  return '<button class="reportSort" data-report="'+id+'" data-col="'+index+'" title="'+label+'">'+text+' <span>'+icon(dir===1?'asc':dir===-1?'desc':'sort')+'</span></button>'
}
const tableRows=(heads,rows)=>rows.map(r=>'<tr>'+r.map((v,i)=>'<td data-label="'+esc(heads[i])+'">'+v+'</td>').join('')+'</tr>').join('')
const table = (heads,rows,orderId,footer) => '<div class="scroll"><table><thead><tr>'+heads.map((h,i)=>'<th>'+(orderId?sortHeading(orderId,i,h):h)+'</th>').join('')+'</tr></thead><tbody>'+tableRows(heads,rows)+'</tbody>'+(footer?'<tfoot>'+tableRows(heads,[footer])+'</tfoot>':'')+'</table>'+(rows.length?'':'<p>Нет записей за этот период</p>')+'</div>'

function reportTable(id,headers,list,keys,cells,renderRows){
  const ordered=list.map((item,index)=>({item,index,values:keys(item)}))
  const order=reportOrder.get(id)
  if(order)ordered.sort((a,b)=>reportCompare(a.values[order.index],b.values[order.index],order.dir))
  const controls='<div class="mobileSort"><label>Сортировка <select data-mobile-sort="'+id+'"><option value="">Исходный порядок</option>'+
    headers.map((h,i)=>h?[-1,1].map(d=>'<option value="'+i+','+d+'" '+(order?.index===i&&order.dir===d?'selected':'')+'>'+h+(d===1?' по возрастанию':' по убыванию')+'</option>').join(''):'').join('')+'</select></label></div>'
  return controls+(renderRows?renderRows(headers,ordered,cells):table(headers,ordered.map(r=>cells(r.item,r.index)),id))
}
function orderTree(port){
  const sort=reportOrder.get('tree')
  if(!sort)return port.nodes
  const groups=new Map()
  for(const record of port.nodes){
    if(!groups.has(record.parent))groups.set(record.parent,[])
    groups.get(record.parent).push(record)
  }
  const key=r=>[r.node.name,r.node.weight,r.actual,r.target,r.node.lots,r.node.price,
    r.amount,r.amount-port.p.target*r.target,r.target*port.p.target][sort.index]
  function visit(parent){
    const group=groups.get(parent)||[]
    return group.sort((a,b)=>reportCompare(key(a),key(b),sort.dir)).flatMap(r=>[r,...visit(r.id)])
  }
  return visit('')
}
export function bindSorting(drawTree,redrawManualQuotes){
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-report]')
    if(!button)return
    const id=button.dataset.report,index=+button.dataset.col
    const prev=reportOrder.get(id)
    const dir=nextSort(prev?.index===index?prev.dir:0)
    if(dir)reportOrder.set(id,{index,dir})
    else reportOrder.delete(id)
    if(id==='manual')return redrawManualQuotes()
    if(id==='tree')drawTree()
    else{
      const restore=captureListPosition()
      render()
      restore()
    }
  })
  document.addEventListener('change',e=>{
    const id=e.target.dataset.mobileSort
    if(!id)return
    const [index,dir]=e.target.value.split(',').map(Number)
    if(dir)reportOrder.set(id,{index,dir})
    else reportOrder.delete(id)
    if(id==='manual')return redrawManualQuotes()
    render()
  })
}

export { table, tableRows, orderTree, reportCompare, reportOrder, reportTable, sortHeading }
