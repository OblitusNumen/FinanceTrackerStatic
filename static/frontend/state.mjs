export const today = new Date().toLocaleDateString('sv-SE')

export const dataset={
  data: undefined,
  version: undefined
}

export const decimalSeparator=()=>dataset.data?.decimalSeparator==='.'?'.':','

export function languageFrom(search){
  const value=new URLSearchParams(search).get('lang')
  return ['en','system'].includes(value)?value:'ru'
}
export function systemLanguage(languages=globalThis.navigator?.languages??[globalThis.navigator?.language]){
  for(const locale of languages){
    const base=locale?.toLowerCase().split('-')[0]
    if(base==='ru'||base==='en')return base
  }
  return 'ru'
}
export function dateFormatFrom(search){
  const value=new URLSearchParams(search).get('dates')
  return ['iso','dmy','system'].includes(value)?value:'local'
}
export const ui={
  dateFormat:dateFormatFrom(globalThis.location?.search),
  languageMode:languageFrom(globalThis.location?.search),
  get language(){return this.languageMode==='system'?systemLanguage():this.languageMode},
  set language(value){this.languageMode=value},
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
