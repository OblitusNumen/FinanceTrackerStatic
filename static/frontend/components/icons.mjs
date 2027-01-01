function icon(name){
  if(name==='lock'||name==='unlock'){
    const shape=name==='lock'
      ? '<path d="M7 11V7a5 5 0 0 1 10 0v4"/><rect x="3" y="10" width="18" height="12" rx="3" fill="currentColor" stroke="none"/><path d="M12 15v3" stroke="white"/>'
      : '<path d="M13 12V6a4.5 4.5 0 0 1 9 0v2"/><rect x="2" y="12" width="15" height="10" rx="2"/>'
    return `<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">${shape}</svg>`
  }
  const paths={
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6M12 7v.3',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
    calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M8 14h2v2H8z',
    analysis:'M3 3v18h18M7 16v-4m5 4V8m5 8v-6M6 8l6-5 5 3 4-4',
    cart:'M2 4h3l3 12h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
    wallet:'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8m1 4h-5a2 2 0 0 0 0 4h5z',
    target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-4 0v4h4',
    funds:'M16 6a6.5 3 0 1 1-13 0 6.5 3 0 1 1 13 0M3 6v10c0 1.6 3 3 6.5 3M3 11c0 1.7 3 3 6.5 3M16 6v3m6 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
    transfer:'M3 7h17l-4-4m4 14H3l4 4',
    percent:'M5 19 19 5M10 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0m10 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6',
    bank:'M2 9l10-6 10 6H2zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
    rise:'M3 18l7-7 4 4 7-9m-7 0h7v7',
    pie:'M10 3a9 9 0 1 0 11 11H10zM14 2v8h8a9 9 0 0 0-8-8z',
    receipt:'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zM9 8h6M9 12h6',
    
    close:'M6 6l12 12M18 6 6 18',
    refresh:'M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 14-1l1 4M4 13l1 4a8 8 0 0 0 14-1',

    plus:'M12 5v14M5 12h14',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    move:'M5 19 19 5M6 5h13v13',right:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',
    back:'M20 12H4m7-7-7 7 7 7',undo:'M4 10h10a6 6 0 0 1 0 12M4 10l6-6m-6 6 6 6',
    link:'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
    check:'M4 12l5 5L20 6',warn:'M12 3 2 21h20L12 3zm0 6v5m0 3v.2',
    asc:'M12 20V4m-6 6 6-6 6 6',desc:'M12 4v16m-6-6 6 6 6-6',
    unfold:'M5 9l7-6 7 6M5 15l7 6 7-6',fold:'M5 4l7 6 7-6M5 20l7-6 7 6',
    sort:'M7 20V4L3 8m4-4 4 4m6-4v16l4-4m-4 4-4-4'
  }
  return `<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}

export { icon }
