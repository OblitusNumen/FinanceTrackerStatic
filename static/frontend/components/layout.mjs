export { table, tableRows } from './sorting.mjs'

const section = (title,html) => `<section><h2>${title}</h2>${html}</section>`
const cards = (...items) => '<div class="cards">'+items.map(([name,value,note=''])=>`<article><small>${name}</small><strong>${value}</strong><small>${note}</small></article>`).join('')+'</div>'
export { cards, section }
