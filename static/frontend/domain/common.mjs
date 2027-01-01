const sum = (arr,fn=x=>x) => arr.reduce((s,x)=>s+fn(x),0)

export { sum }
