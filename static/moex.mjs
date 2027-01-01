const rub=['TQOB','TQCB','TQRD'],fx=['TQOY','TQOD','TQOE','TQUD']
const markets={'/quotes':['stock','shares','TQBR'],'/metals':['currency','selt','CETS'],
  '/futures':['futures','forts','RFUD'],'/options':['futures','options','ROPD']}
const names={GLD:'Золото',SLV:'Серебро',PLT:'Платина',PLD:'Палладий'}
const currency=x=>x==='SUR'?'RUB':x
const round=x=>+x.toFixed(6)
const rows=block=>block.data.map(row=>Object.fromEntries(block.columns.map((k,i)=>[k,row[i]])))
const failure='Нет ответа MOEX. Проверьте сеть и доверие браузера к сертификатам Минцифры.'
async function iss(path,params){
  const url=new URL('https://iss.moex.com/iss/'+path+'securities.json')
  url.search=new URLSearchParams({'iss.meta':'off',...params})
  try{
    const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(60000)})
    if(response.ok)return await response.json()
  }catch{}
  throw Error(failure)
}
const route=(engine,market,board)=>'engines/'+engine+'/markets/'+market+'/boards/'+board+'/'
export function prices(payload,board,table={},missing=new Set()){
  const market=new Map(rows(payload.marketdata).map(x=>[x.SECID,x]))
  const rates=Object.assign(Object.create(null),table.rates,{RUB:1})
  const derivative=['RFUD','ROPD'].includes(board),bond=rub.includes(board)||fx.includes(board)
  const quotes=Object.create(null)
  for(const s of rows(payload.securities)){
    const id=s.SECID,m=market.get(id)??{}
    const fields=derivative?['LAST','SETTLEPRICE','PREVSETTLEPRICE','PREVPRICE']:['LAST','MARKETPRICE','PREVPRICE']
    const value=f=>f.startsWith('PREV')?s[f]:m[f]
    const field=fields.find(f=>value(f)>0)
    if(!field)continue
    const q={board,name:s.SHORTNAME||id,field,price:value(field),lot:s.LOTSIZE}
    if(derivative){
      if(s.MINSTEP>0&&s.STEPPRICE>0)quotes[id]={...q,lot:1,step:s.MINSTEP,stepPrice:s.STEPPRICE,
        expiry:s.LASTTRADEDATE,asset:s.ASSETCODE,strike:s.STRIKE,option:s.OPTIONTYPE,underlying:s.UNDERLYINGASSET}
      continue
    }
    const settlement=currency(s.CURRENCYID===undefined?'SUR':s.CURRENCYID)
    if(!q.lot||(!bond&&settlement!=='RUB'))continue
    Object.assign(q,{title:s.SECNAME||'',isin:s.ISIN||'',date:field==='PREVPRICE'?s.PREVDATE:null})
    if(board==='CETS'){
      if(!/^(GLD|PLT|PLD|SLV)RUB_(TOD|TOM|SPT)$/.test(id))continue
      q.name=names[id.slice(0,3)]+' · '+id.slice(-3)
      q.unit='г'
    }
    if(bond){
      const faceUnit=currency(s.FACEUNIT)
      if(!s.FACEVALUE||s.ACCRUEDINT==null)continue
      if(!rates[faceUnit]||!rates[settlement]){missing.add('Курс ЦБ');continue}
      const face=s.FACEVALUE*rates[faceUnit],accrued=s.ACCRUEDINT*rates[settlement]
      Object.assign(q,{price:round(q.price*face/100+accrued),face:round(face),accrued:round(accrued),
        faceUnit,settlement,rateDate:faceUnit==='RUB'&&settlement==='RUB'?null:table.date,
        maturity:s.MATDATE,reg:s.REGNUMBER,latin:s.LATNAME})
    }
    quotes[id]=q
  }
  return quotes
}
async function batch([engine,market,board],ids,table,missing){
  const futures=engine==='futures'
  const payload=await iss(route(engine,market,board),{'iss.only':'marketdata,securities',
    'marketdata.columns':futures?'SECID,LAST,SETTLEPRICE':'SECID,LAST,MARKETPRICE',
    'securities.columns':futures?'SECID,SHORTNAME,PREVSETTLEPRICE,PREVPRICE,MINSTEP,STEPPRICE,LASTTRADEDATE,ASSETCODE,STRIKE,OPTIONTYPE,UNDERLYINGASSET':
      'SECID,SHORTNAME,SECNAME,ISIN,LOTSIZE,PREVPRICE,PREVDATE,FACEUNIT,FACEVALUE,ACCRUEDINT,CURRENCYID,MATDATE,REGNUMBER,LATNAME',
    ...(ids?{securities:ids.join(',')}:{})})
  return prices(payload,board,table,missing)
}
async function bonds(params,search){
  const board=params.get('board'),q=params.get('q'),start=Number(params.get('start'))
  const missing=new Set(),quotes=Object.create(null)
  let ids=[],next=null
  if(!search)ids=params.get('securities')?.split(',')??[]
  else if(board==='FX'&&!q){
    const symbols=new Set()
    await Promise.all([...rub,...fx].map(async b=>{
      try{
        const data=await iss(route('stock','bonds',b),{'iss.only':'securities','securities.columns':'SECID,FACEUNIT'})
        for(const x of rows(data.securities))if(x.FACEUNIT&&currency(x.FACEUNIT)!=='RUB')symbols.add(x.SECID)
      }catch{missing.add(b)}
    }))
    if(missing.size===7)throw Error(failure)
    ids=[...symbols].sort().slice(start,start+20)
    if(symbols.size>start+20)next=start+20
  }else{
    const data=await iss('',{q,start,is_trading:1,group_by:'group',group_by_filter:'stock_bonds'})
    const items=rows(data.securities)
    ids=items.filter(x=>[...rub,...fx].includes(x.primary_boardid)).map(x=>x.secid)
    if(items.length===100)next=start+100
  }
  ids=[...new Set(ids.filter(id=>/^[A-Za-z0-9._-]{1,40}$/.test(id)))]
  const table=await fetch('./rates.json',{cache:'no-store'}).then(r=>r.json()).catch(()=>({}))
  const groups=rub.includes(board)?[[board]]:[rub,fx]
  let success=false
  for(const group of groups){
    const pending=ids.filter(id=>!quotes[id])
    for(let i=0;i<pending.length;i+=20){
      const batches=await Promise.all(group.map(async b=>{
        try{
          const values=await batch(['stock','bonds',b],pending.slice(i,i+20),table,missing)
          success=true
          return values
        }catch{missing.add(b);return {}}
      }))
      for(const data of batches)for(const [id,x] of Object.entries(data)){
        if(board==='FX'&&x.faceUnit==='RUB')continue
        if(!quotes[id]||fx.includes(x.board)&&x.settlement===x.faceUnit)quotes[id]=x
      }
    }
  }
  if(ids.length&&!success)throw Error(failure)
  return {quotes,missing:[...missing],next}
}
export async function request(path){
  const {pathname,searchParams}=new URL(path,'https://iss.moex.com')
  const result=Object.hasOwn(markets,pathname)?{quotes:await batch(markets[pathname])}:await bonds(searchParams,pathname==='/bonds/search')
  const now=new Date()
  return {...result,time:new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,16)}
}
