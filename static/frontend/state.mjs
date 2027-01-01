export const today = new Date().toLocaleDateString('sv-SE')

export const dataset={
  data: undefined,
  version: undefined
}

export const decimalSeparator=()=>dataset.data?.decimalSeparator==='.'?'.':','

export const languageFrom=search=>new URLSearchParams(search).get('lang')==='en'?'en':'ru'
export const ui={
  language:languageFrom(globalThis.location?.search),
  charts: {}, foldedCharts: {}, opFilters: {},
  page: 0,
  m: today.slice(0,7),
  rawKey: 'operations',
  includeCurrent: true,
  ringPath: '',
  flowMode: 'stack',
  chartSnapshot: '',
  homeMode: 'today',
  overviewPeriod: 'month',
  rolling: false,
  opQuery: '',
  allOps: true,
  dashboardRange: null,
  operationLimit: 100,
  flowPeriod: 'month',
  budgetMode: 'fact',
  viewIndex: 0,
  gridDirty: false,
  metricKeys: ['net'],
  metricWindow: 0,
  primary: 0,
  saveError: '',
  refreshingQuotes: false,
  sunPath: '',
  sunMode: 'actual',
  editing: undefined
}
