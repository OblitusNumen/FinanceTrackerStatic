import {mountDates} from './components/calendar.mjs'
import {guide,mountGuide} from './views/guide.mjs'
import {mountOverview,unmountOverview} from './views/home-summary.mjs'
import {readHome} from './home-options.mjs'
import { gridEditor } from './views/settings.mjs'
import { overview } from './views/overview.mjs'
import { observeOperations, operations, unmountOperations } from './views/operations.mjs'
import { cashflow } from './views/cashflow.mjs'
import { budget } from './views/budget.mjs'
import { funds } from './views/funds.mjs'
import { alignSnapshot } from './components/charts.mjs'
import { capital } from './views/capital.mjs'
import { holdings } from './views/portfolio.mjs'
import { rebalance } from './views/rebalance.mjs'
import { metricsView, mountMetrics, unmountMetrics } from './views/metrics.mjs'
import { storage } from './storage/api.mjs'
import { dataset, ui } from './state.mjs'
import { followHistory, pageFromPath, sectionURL } from './router.mjs'
import { registerPages, render } from './render.mjs'
import { $ } from './components/format.mjs'
import './events.mjs'

registerPages([
  {html:overview,mount:mountOverview,unmount:unmountOverview},{html:operations,mount:observeOperations,unmount:unmountOperations},{html:cashflow},
  {html:budget},{html:funds},{html:capital,mount:alignSnapshot},{html:holdings},{html:rebalance},
  {html:gridEditor},{html:metricsView,mount:mountMetrics,unmount:unmountMetrics},{html:guide,mount:mountGuide}
])

storage.load().then(result=>{
  dataset.data=result.data
  dataset.version=result.version
  history.scrollRestoration='manual'
  if(Number.isInteger(history.state?.finance))ui.viewIndex=history.state.finance
  ui.page=pageFromPath(location.pathname)
  readHome(location.search)
  history.replaceState({finance:ui.viewIndex},'',sectionURL(ui.page))
  render()
  mountDates()
  window.addEventListener('popstate',followHistory)
}).catch(err=>$('view').textContent=err.message)
