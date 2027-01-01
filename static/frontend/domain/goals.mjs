import { today } from './periods.mjs'
import { types } from './cashflow.mjs'

function finishGoal(d,index,operation,manual){
  const goal=d.funds.goals[index]
  if(goal.goalLink||goal.completedOn)throw Error('Цель уже выполнена')
  if(manual){
    if(!manual.date||manual.date>today||!(manual.amount>=0))throw Error('Проверьте дату и сумму покупки')
    goal.completedOn=manual.date
    goal.actualCost=manual.amount
    return manual
  }
  const purchase=d.operations[operation]
  if(!purchase||purchase.goalLink||purchase.type!==types[1]||!(purchase.amount>0)||purchase.date>today)
    throw Error('Выберите расход с положительной суммой не позднее сегодняшнего дня.')
  const link=Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16).padStart(8,'0')).join('')
  goal.goalLink=purchase.goalLink=link
  return purchase
}
function reopenGoal(d,index){
  const goal=d.funds.goals[index]
  if(goal.completedOn){
    delete goal.completedOn
    delete goal.actualCost
    return
  }
  const purchase=d.operations.find(o=>goal.goalLink&&o.goalLink===goal.goalLink)
  if(!purchase)throw Error('Связанный расход не найден')
  delete purchase.goalLink
  delete goal.goalLink
}

export { finishGoal, reopenGoal }
