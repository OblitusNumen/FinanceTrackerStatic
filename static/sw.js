const version="f86f1d72d29a39fb29a4",files=["client.mjs", "demo.json", "frontend/actions.mjs", "frontend/analytics/formulas.mjs", "frontend/analytics/registry.mjs", "frontend/analytics/trends.mjs", "frontend/components/calendar.mjs", "frontend/components/charts.mjs", "frontend/components/feedback.mjs", "frontend/components/format.mjs", "frontend/components/icons.mjs", "frontend/components/layout.mjs", "frontend/components/quotes.mjs", "frontend/components/reports.mjs", "frontend/components/rows.mjs", "frontend/components/scroll.mjs", "frontend/components/sorting.mjs", "frontend/domain/budget.mjs", "frontend/domain/capital.mjs", "frontend/domain/cashflow.mjs", "frontend/domain/common.mjs", "frontend/domain/funds.mjs", "frontend/domain/goals.mjs", "frontend/domain/operations.mjs", "frontend/domain/periods.mjs", "frontend/domain/portfolio.mjs", "frontend/domain/rebalance.mjs", "frontend/english.mjs", "frontend/events.mjs", "frontend/guide/budget-en.webp", "frontend/guide/budget-ru.webp", "frontend/guide/capital-en.webp", "frontend/guide/capital-ru.webp", "frontend/guide/check-en.webp", "frontend/guide/check-ru.webp", "frontend/guide/data-en.webp", "frontend/guide/data-ru.webp", "frontend/guide/flow-en.webp", "frontend/guide/flow-ru.webp", "frontend/guide/goals-en.webp", "frontend/guide/goals-ru.webp", "frontend/guide/metrics-en.webp", "frontend/guide/metrics-ru.webp", "frontend/guide/operation-en.webp", "frontend/guide/operation-ru.webp", "frontend/guide/portfolio-en.webp", "frontend/guide/portfolio-ru.webp", "frontend/guide/rebalance-en.webp", "frontend/guide/rebalance-ru.webp", "frontend/guide/today-en.webp", "frontend/guide/today-ru.webp", "frontend/guide/transfers-en.webp", "frontend/guide/transfers-ru.webp", "frontend/home-options.mjs", "frontend/locale.mjs", "frontend/main.mjs", "frontend/render.mjs", "frontend/router.mjs", "frontend/routes.mjs", "frontend/state.mjs", "frontend/storage/api.mjs", "frontend/storage/grid.mjs", "frontend/styles/base.css", "frontend/styles/budget.css", "frontend/styles/charts-extra.css", "frontend/styles/charts.css", "frontend/styles/editors.css", "frontend/styles/guide.css", "frontend/styles/metrics.css", "frontend/styles/overview.css", "frontend/styles/portfolio.css", "frontend/styles/rebalance.css", "frontend/styles/reports.css", "frontend/styles/tables.css", "frontend/tree.mjs", "frontend/views/allocation-charts.mjs", "frontend/views/budget.mjs", "frontend/views/capital-charts.mjs", "frontend/views/capital.mjs", "frontend/views/cashflow.mjs", "frontend/views/flow-charts.mjs", "frontend/views/funds.mjs", "frontend/views/guide.mjs", "frontend/views/home-summary.mjs", "frontend/views/metrics.mjs", "frontend/views/operations.mjs", "frontend/views/overview.mjs", "frontend/views/portfolio.mjs", "frontend/views/quotes.mjs", "frontend/views/rebalance.mjs", "frontend/views/settings.mjs", "icon192.png", "icon512.png", "index.html", "manifest.webmanifest", "moex.mjs", "rates.json", "style.css", "validate.mjs"]
const root=self.registration.scope
const prefix='finance:'+root+':'
const cacheName=prefix+version
const assets=new Set(files.map(path=>new URL(path,root).href))
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll([...assets].map(url=>new Request(url,{cache:'reload'})))
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const url=new URL(event.request.url)
  url.search=''
  if(url.href===root)url.pathname+='index.html'
  if(!assets.has(url.href))return
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    if(url.href===root+'rates.json'){
      try{
        const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(6000)})
        if(res.ok&&(await res.clone().json()).rates){
          await cache.put(url,res.clone())
          return res
        }
      }catch{}
    }
    return await cache.match(url)??fetch(event.request)
  })())
})
