// Save both axes before replacing list nodes. An intentional navigation starts fresh.
function captureListPosition(selectors=viewScrollers){
  const y=window.scrollY
  const expanded=Array.from(document.querySelectorAll('details[data-keep-open][open]'),el=>el.id).filter(Boolean)
  const positions=selectors.split(',').map(selector=>[selector,
    Array.from(document.querySelectorAll(selector),el=>[el.scrollLeft,el.scrollTop])])
  return ()=>{
    for(const id of expanded){
      const details=document.getElementById(id)
      if(details)details.open=true
    }
    for(const [selector,offsets] of positions){
      document.querySelectorAll(selector).forEach((el,i)=>{
        if(offsets[i])el.scrollTo(...offsets[i])
      })
    }
    if(window.scrollY!==y)window.scrollTo(0,y)
  }
}
const viewScrollers='nav,.matrixScroll,#treeScroll,#gridArea,#tsv,#raw,#view .scroll,.flowScroll,.sunRows,.briefTable,#activityRows'

export { captureListPosition }
