import {ui} from '../state.mjs'
import {guideTopic,guideURL,localizedPath,viewPaths} from '../routes.mjs'
import {openGuide} from '../router.mjs'
import {icon} from '../components/icons.mjs'

const t=(ru,en)=>ui.language==='en'?en:ru
const topics=[
  ['capital',5,'Первый снимок','First snapshot'],
  ['operation',1,'Доходы и расходы','Income and expenses'],
  ['transfers',1,'Переводы и кредиты','Transfers and loans'],
  ['today',0,'Обзор и ликвидность','Overview and liquidity'],
  ['budget',3,'Бюджет','Budget'],
  ['flow',2,'Денежный поток','Cash flow'],
  ['check',5,'Сверка переоценки','Revaluation check'],
  ['goals',4,'Цели и фонды','Goals and funds'],
  ['portfolio',6,'Портфель','Portfolio'],
  ['rebalance',7,'Ребалансировка','Rebalancing'],
  ['metrics',9,'Показатели','Metrics'],
  ['data',8,'Данные и копии','Data and backups']
]
const pageNames=[
  ['Обзор','Overview'],['Операции','Transactions'],['Денежный поток','Cash flow'],['Бюджет','Budget'],
  ['Цели и фонды','Goals and funds'],['Капитал','Capital'],['Портфель','Portfolio'],['Ребалансировка','Rebalancing'],
  ['Данные','Data'],['Показатели','Metrics']
]
const link=(id,text,active=false)=>`<a href="${guideURL(id)}" data-guide="${id}" ${active?'aria-current="page"':''}>${text}</a>`
function go(id){
  const [,page]=topics.find(x=>x[0]===id)
  const path=viewPaths[page]+(id==='transfers'?'?view=transfers':'')
  return `<a class="guideGo" href="${localizedPath(path)}">${t('Открыть','Open')} «${t(...pageNames[page])}» ${icon('right')}</a>`
}
function picture(id){
  const [, ,ru,en]=topics.find(x=>x[0]===id)
  const title=t(ru,en)
  return `<button type="button" class="guideShot" aria-label="${t('Увеличить снимок','Enlarge screenshot')} · ${title}">
    <img src="./frontend/guide/${id}-${ui.language}.webp" alt="${title}" decoding="async">
    <span>${icon('search')}</span></button>`
}
function diagram(label,items){
  return `<figure class="guideDiagram"><figcaption>${label}</figcaption><div>${items.map(([name,value],i)=>`
    ${i?icon('right'):''}<div><small>${name}</small><b>${value}</b></div>`).join('')}</div></figure>`
}
function brief(){
  const steps=[
    ['capital',t('Запишите остатки','Record your balances'),
      t('В «Капитале» найдите «Исходные данные». Добавьте снимок на начало дня и внесите суммы на счетах, наличные и долги.','In Capital, find Source data. Add a snapshot for the start of the day and enter account balances, cash and debts.')],
    ['operation',t('Добавьте операцию','Add a transaction'),
      t('В «Операциях» нажмите «+ Операция». Для покупки продуктов на 1 700 ₽ выберите «Расход» и введите 1700 без минуса.','In Transactions, add a transaction. For ₽1,700 spent on groceries, choose Expense and enter 1700 without a minus sign.')],
    ['today',t('Проверьте итог','Review your totals'),
      t('Откройте «Обзор» → «Сегодня». Проверьте последние операции и ликвидность. Чтобы увидеть остаток бюджета, задайте план на месяц в «Бюджете».','Open Overview → Today. Check recent transactions and liquidity. To see the remaining budget, set a monthly plan in Budget.')]
  ]
  return `<div class="guideIntro"><h2>${t('Первые шаги','First steps')}</h2><p>${t('Начните с одного снимка и сегодняшних операций. Историю за прошлые месяцы можно добавить позже.','Start with one snapshot and today’s transactions. You can fill in earlier months later.')}</p></div>
    <div class="guideSteps">${steps.map(([id,title,body],i)=>`<section>
      <h3><span>${i+1}</span>${title}</h3><p>${body}</p>${picture(id)}${go(id)}</section>`).join('')}</div>
    ${diagram(t('Как меняются деньги на карте','How your card balance changes'),[
      [t('Утром','Morning'),'20 000 ₽'],[t('Покупка','Purchase'),'−1 700 ₽'],[t('Возврат','Refund'),'+200 ₽'],[t('Осталось','Remaining'),'18 500 ₽']
    ])}
    <p class="guideHint">${t('Перевод между своими картами можно пропустить. Возврат за покупку запишите как «Уменьшение расхода» в той же категории.','Skip transfers between your own cards. Record a refund as an expense reduction in the original category.')}</p>
    <div class="guideMore">${link('operation',t('Что считать расходом','What counts as an expense'))}${link('budget',t('Как задать план','Set a budget'))}${link('data',t('Как сохранить копию','Back up your data'))}</div>`
}
function instructions(id){
  const list=(...lines)=>'<ol>'+lines.map(x=>'<li>'+x+'</li>').join('')+'</ol>'
  const example=(ru,en)=>'<p class="guideExample">'+t(ru,en)+'</p>'
  switch(id){
    case 'capital':return list(
      t('Выберите дату и соберите остатки из всех банков и брокерских отчётов на начало этого дня. Пересчитайте валюту в рубли по курсу на дату снимка.','Collect opening balances from every bank and broker for the same date. Convert foreign currency to rubles at that date’s rate.'),
      t('Внизу страницы, в «Исходных данных», нажмите «+ Снимок капитала». Укажите дату. Нажмите сумму в столбце нового снимка, чтобы изменить её. Долги вводите положительными числами.','In Source data at the bottom, add a snapshot and choose its date. Click a value in the new column to edit it. Enter debts as positive amounts.'),
      t('В «Настроить группы» выберите, какие статьи прибавлять или вычитать. Ипотека уменьшает стоимость имущества и общий капитал. В финансовый капитал она не входит.','Use Configure groups to choose which items to add or subtract. A mortgage reduces property equity and total wealth. It is excluded from financial wealth.'),
      t('Повторяйте снимок раз в месяц или чаще. Удобно делать это первого числа до первых операций.','Repeat monthly or more often. The first day of the month before any transactions works well.')
    )+example('Для снимков на 1 января и 1 февраля в расчёт войдут операции с 1 по 31 января. Покупка 1 февраля попадёт в следующий период.','Snapshots on 1 January and 1 February cover transactions from 1 to 31 January. A purchase on 1 February belongs to the next period.')
    case 'operation':return list(
      t('Сверьте выписки по всем счетам и наличные траты. Запишите каждую покупку один раз. Обычно сумма положительная, направление задаёт тип операции.','Check all statements and cash purchases. Record each purchase once. Normally the amount is positive and the type sets its direction.'),
      t('Зарплата и подработка — «Доход внешний». Покупки, услуги, переводы другим людям в оплату своей доли — «Расход». Выберите категорию из списка.','Use external income for salary and side jobs. Use expenses for goods, services or payment of your share to someone else. Choose a category from the list.'),
      t('Возвраты, кешбэк за покупку и возмещения от друзей — «Уменьшение расхода» в исходной категории на дату поступления. Это правило действует и в следующем месяце.','Record refunds, purchase cashback and reimbursements as expense reductions in the original category on the date received, even in a later month.'),
      t('Проценты по вкладам, купоны и дивиденды — «Доход на капитал». Налоги на эти доходы и тарифы брокера — «Расход на капитал». Возврат тарифа занесите в ту же статью со знаком минус. Комиссии за сделки и их возвраты отдельно не записывайте.','Deposit interest, coupons and dividends are capital income. Related taxes and broker service fees are capital expenses. Record a fee refund as a negative expense in the same category. Omit trading commissions and their rebates.')
    )+example('Пример. Вы заплатили за общий ужин 3 000 ₽. Друг вернул 1 200 ₽. Введите расход 3000 и уменьшение расхода 1200 в одной категории. Ваш расход составит 1 800 ₽.','Example. You paid ₽3,000 for dinner and a friend returned ₽1,200. Enter a 3000 expense and a 1200 reduction in the same category. Your share is ₽1,800.')
    case 'transfers':return list(
      t('Переводы между своими картами, снятие и внесение наличных, покупку бумаг и реинвестирование пропускайте в доходах и расходах.','Omit transfers between your cards, cash withdrawals and deposits, purchases of securities and reinvestments from income and expenses.'),
      t('Если деньги переместились между ликвидными счетами и вкладом или брокером, в «Операциях» откройте «Переводы». Нажмите «+ Перевод», выберите направление и укажите сумму. Это уточняет ликвидность.','For transfers between liquid accounts and deposits or brokerage accounts, open Transfers under Transactions, add a transfer and choose the direction and amount. This updates liquidity.'),
      t('Получение кредита и погашение основного долга отражаются в остатках снимка. Проценты по кредиту или ипотеке запишите как обычный расход. Покупку по кредитке учитывайте один раз, при оплате покупки.','Loan proceeds and principal repayments appear in snapshot balances. Record loan or mortgage interest as an ordinary expense. Count a credit card purchase once, when you buy the item.')
    )+example('Закрыли вклад на 100 000 ₽ и получили 5 000 ₽ процентов. В «Переводах» укажите поступившие на карту 105 000 ₽, а в доходах на капитал — 5 000 ₽. В ликвидность проценты попадут один раз.','A ₽100,000 deposit pays ₽5,000 interest. Record the full ₽105,000 credited to your card as a transfer and ₽5,000 as capital income. Interest enters liquidity once.')
    case 'today':return list(
      t('В режиме «Сегодня» центр кольца показывает остаток по плану или перерасход. При тратах вне плана проверьте отдельный остаток под кольцом.','In Today, the ring shows the remaining budget or overspend. If there are unplanned expenses, check the adjusted balance below the ring.'),
      t('Нажмите значок информации у чистой ликвидности. В расчёт входят ликвидные средства последнего снимка с учётом кредитки, операционный поток и переводы с даты снимка. Доходы брокера сами по себе ликвидность не увеличивают.','Open the information button next to net liquidity. The calculation uses liquid balances after credit card debt, operating cash flow and transfers since the snapshot. Brokerage income alone does not increase liquidity.'),
      t('В «Аналитике» выберите период для сравнения денежных потоков и изменения капитала. В «Сегодня» всегда показан текущий месяц.','In Analytics, choose a period to compare cash flows and wealth changes. Today always uses the current month.')
    )+diagram(t('Пример расчёта ликвидности','Liquidity example'),[[t('По снимку','Snapshot'),'30 000 ₽'],[t('Поток','Cash flow'),'+15 000 ₽'],[t('На вклад','To deposit'),'−10 000 ₽'],[t('Ликвидность','Liquidity'),'35 000 ₽']])
    case 'budget':return list(
      t('Выберите месяц вверху страницы. Внизу откройте «Редактирование плана». Выбранный месяц закреплён слева. Нажмите сумму или прочерк и введите лимит.','Choose the month at the top. In the plan editor below, the selected month is pinned on the left. Click an amount or dash to enter a limit.'),
      t('Пустая ячейка убирает план, ноль устанавливает нулевой лимит. Для новой статьи нажмите «+ Статья бюджета». В «Данных» проверьте связь категорий со статьями бюджета.','A blank cell removes the plan. Zero sets a zero limit. Add a budget item if needed, then check category mappings in Data.'),
      t('В таблице «План и факт по статьям» сравните расходы с лимитами. Цвет показывает темп трат. В строке «Всего расходов» учтены и внеплановые траты.','Compare spending with limits in the plan vs actual table. Color indicates spending pace. Total expenses include unplanned spending.')
    )+example('При плане 40 000 ₽, расходах по плану 30 000 ₽ и внеплановых 3 000 ₽ остатки составят 10 000 ₽ и 7 000 ₽ соответственно.','A ₽40,000 plan with ₽30,000 in planned and ₽3,000 in unplanned spending leaves ₽10,000 before extras and ₽7,000 after them.')
    case 'flow':return list(
      t('Выберите месяц, квартал, год или всё время. В режиме месяца верхние графики показывают динамику за 12 месяцев, таблица и категории — выбранный месяц.','Select a month, quarter, year or all time. In monthly mode the top charts cover 12 months. The table and categories cover the selected month.'),
      t('Операционный поток равен внешним доходам за вычетом расходов с учётом возвратов. Разделите его на внешние доходы, чтобы получить норму сбережений.','Operating cash flow is external income minus expenses after refunds. Divide it by external income for the savings rate.'),
      t('Суммарный денежный поток складывается из операционного потока и потока от капитала. Переоценка в него не входит.','Total cash flow combines operating cash flow and net capital income. It excludes revaluation.'),
      t('Покрытие расходов капиталом равно потоку от капитала, делённому на расходы. В самом потоке из доходов от капитала вычтены связанные расходы.','Expense coverage is net capital income divided by expenses. Capital expenses are deducted from capital income.'),
      t('Нажмите категорию в легенде или день на календаре, чтобы увидеть исходные операции.','Click a legend category or a calendar day to inspect the transactions.')
    )+diagram(t('Норма сбережений','Savings rate'),[[t('Доходы','Income'),'100 000 ₽'],[t('Расходы','Expenses'),'−60 000 ₽'],[t('Поток','Cash flow'),'40 000 ₽'],[t('Сбережения','Savings'),'40%']])
    case 'check':return list(
      t('В «Капитале» откройте индикатор сверки рядом с изменением капитала или нажмите ячейку «Сверка переоценки» в исходных данных. Для первого снимка сверки нет.','Open the check indicator next to the wealth change chart or click a revaluation check cell in Source data. The first snapshot has no preceding period.'),
      t('Расчётная переоценка равна изменению общего капитала за вычетом операционного потока и потока от капитала. Введите только объяснимую часть по отчётам за тот же период.','Calculated revaluation equals the change in total wealth minus operating and capital cash flows. Enter only the part explained by statements for the same period.'),
      t('Для каждого счёта возьмите конечный остаток минус начальный и вычтите сумму в скобках (пополнения − выводы + дивиденды + купоны − налоги − тарифы + кешбэк). Сложите результаты. Дробные числа пишите с точкой.','For each account, take the closing balance minus the opening balance and subtract (deposits − withdrawals + dividends + coupons − taxes − fees + cashback). Add the results. Use decimal points.'),
      t('Сохраните формулу. Ноль означает совпадение. Плюс может указывать на пропущенный доход, минус — на расход. Проверьте также даты, оценки имущества и валютные курсы.','Save the formula. Zero means the values match. A positive residual can indicate missing income and a negative one a missing expense. Also check dates, property values and exchange rates.')
    )+example('Пример формулы по одному счёту — <code>=115000-100000-(12000+300-40)</code>. Отчёт объясняет 2 740 ₽. При расчётной переоценке 3 000 ₽ останется проверить 260 ₽.','Example for one account — <code>=115000-100000-(12000+300-40)</code>. The statement explains ₽2,740. If calculated revaluation is ₽3,000, check the remaining ₽260.')
    case 'goals':return list(
      t('Укажите целевую норму сбережений. Из операционного потока вычитаются нормативные сбережения. Разница увеличивает или уменьшает баланс фондов с первого месяца операций.','Set a target savings rate. Operating cash flow minus required savings increases or reduces the fund balance, starting with the first month of transactions.'),
      t('Нажмите «+ Цель». Укажите цену, уже отложенную сумму, ежемесячный взнос, начало и важность. Накопленные суммы резервируются в фондах.','Add a goal. Enter price, initial savings, monthly contribution, start month and priority. Accumulated amounts are reserved in the funds.'),
      t('После накопления проверяются очередь, остаток фонда и пауза. Приоритет получают более важные цели, затем раньше накопленные. Если денег на очередную цель не хватает, следующие ждут.','Once funded, goals are checked against priority, available funds and the waiting period. Higher priorities come first, then goals funded earlier. If funds run out, later goals wait.'),
      t('После покупки привяжите существующий расход. Для подарка можно завершить цель вручную с нулевой стоимостью. Ручное завершение не создаёт операцию.','Link a purchase to an existing expense. For a gift, complete the goal manually at zero cost. Manual completion creates no transaction.')
    )+diagram(t('При норме 30% и доходе 100 000 ₽','At a 30% target and ₽100,000 income'),[[t('Поток','Cash flow'),'40 000 ₽'],[t('Сбережения','Savings'),'−30 000 ₽'],[t('В фонды','Fund change'),'+10 000 ₽']])
    case 'portfolio':return list(
      t('В «Позициях портфеля» добавьте категории и активы. Найдите бумагу по названию или тикеру либо создайте свою позицию. Для каждого уровня задайте доли внутри родительской категории.','Add categories and holdings in the holdings table. Search by name or ticker, or enter a custom holding. Set each weight within its parent group.'),
      t('Проверьте, что доли соседних позиций составляют 100%. Для акций одного эмитента с общей целью используйте составной актив.','Sibling weights should total 100%. Use a composite holding for securities from one issuer that share a target.'),
      t('Для лотов укажите цену, размер лота и количество лотов. Для позиции без лотов укажите общую стоимость. Обновляйте котировки через MOEX, а остальные цены — кнопкой «Вручную». Проверьте дату и сообщения о пропущенных позициях.','For lots, enter unit price, lot size and number of lots. Otherwise enter the total value. Refresh exchange prices via MOEX and other prices manually. Check the timestamp and any skipped holdings.'),
      t('В «Структуре портфеля» нажмите сектор для перехода внутрь категории. Поиск показывает и путь к позиции. Замок исключает актив или ветку из сделок.','Select a sector to drill into a group. Search results show the path to the holding. A lock excludes a holding or branch from trades.')
    )+example('Если на акции приходится 60% портфеля, а на эмитента — 25% акций, его цель во всём портфеле равна 15%.','If stocks account for 60% of the portfolio and an issuer for 25% of stocks, the issuer’s total target is 15%.')
    case 'rebalance':return list(
      t('Обновите цены и проверьте целевые доли. Укажите пополнение, выберите «Только докупка» или «С продажами» — рекомендации обновятся сразу, параметры сохранятся автоматически. Заявки на биржу не отправляются.','Update prices and verify weights. Enter the deposit, select buy only or allow sales. Recommendations update immediately. The app saves the parameters and sends no orders.'),
      t('База расчёта — текущая стоимость портфеля плюс пополнение. До цели со знаком плюс означает недобор, с минусом — избыток. Стрелка показывает эффект сделки.','The calculation uses current portfolio value plus the deposit. A positive gap means underweight, a negative gap means overweight. An arrow shows the trade’s effect.'),
      t('Учитываются ограничения лотов и замки. В составном активе сначала покупаются более дешёвые бумаги и продаются более дорогие. Проверьте остаток, комиссии и налоги перед сделками.','Lot sizes and locks apply. In composite holdings, cheaper securities are bought first and more expensive ones are sold first. Check leftover cash, fees and taxes before trading.'),
      t('После фактических сделок обновите количества в портфеле. Перевод денег брокеру можно записать в «Переводах» для расчёта ликвидности.','After actual trades, update your holdings. A transfer to a broker can be logged under Transfers to track liquidity.')
    )
    case 'metrics':return list(
      t('Введите название показателя в поиск. Добавьте нужные ряды и выберите основной. Для сравнения удобнее брать показатели в одинаковых единицах.','Search for a metric. Add series and select the main one. Comparing metrics in the same units is easier.'),
      t('Чтобы изменить или удалить свой показатель, откройте «Мои формулы» и нажмите карандаш рядом с названием. Если удаление затронет наборы графиков, приложение перечислит их перед подтверждением.','To edit or delete a custom metric, open My formulas and click the pencil next to its name. The confirmation lists any affected presets.'),
      t('Выберите период в верхней панели. Потяните мышью, чтобы измерить изменение. Средняя кнопка перемещает график, сброс возвращает исходный масштаб.','Choose a period in the toolbar. Drag to measure a change. Pan with the middle mouse button and reset to restore the scale.'),
      t('В «Рядах» включите среднее, линейный или экспоненциальный тренд. Значения под курсором относятся к выбранной дате. За пределами графика показаны последние значения.','In Series, turn on the average, linear or exponential trend. Hover for values at a date. Outside the chart you see the latest values.')
    )+example('Изменение капитала и переоценка за месяц могут использовать оценку между снимками или продолжение последнего темпа роста. Для точной сверки используйте снимки в «Капитале».','Monthly changes and revaluation may use interpolation or extrapolation. For exact checks use snapshots in Capital.')
    case 'data':return list(
      t('Перед массовой правкой нажмите «Скачать весь JSON» внизу страницы. Сохраните файл в надёжном месте. Он содержит все финансовые данные.','Before bulk edits, choose Download full JSON at the bottom. Keep the file somewhere safe. It contains all your financial data.'),
      t('Выберите раздел данных. В «Текст TSV» столбцы разделены табуляцией, строки можно копировать в таблицу. Оставьте заголовки на месте. В режиме «Таблица» перемещайтесь между ячейками стрелками.','Select a section. In TSV mode, tabs separate columns. Copy rows into a spreadsheet and keep the headers. In table mode, use arrow keys to navigate.'),
      t('В исходных данных пишите числа без пробелов и разделителей тысяч, с точкой в дробной части. Дата — ГГГГ-ММ-ДД. После редактирования нажмите «Сохранить».','Use a decimal point and no thousands separators in raw data. Dates use YYYY-MM-DD. Save your changes.'),
      t('Для восстановления нажмите «Загрузить JSON», выберите полную копию и проверьте количество операций и снимков перед подтверждением. Текущий набор данных будет заменён целиком.','To restore, select Upload JSON, choose a full backup and check transaction and snapshot counts before confirming. This replaces the entire dataset.')
    )
  }
}
function detailed(topic){
  const [id,,ru,en]=topic
  return `<div class="guideDetail"><div class="guideIndex" role="navigation" aria-label="${t('Темы','Topics')}">
    ${topics.map(([key,,r,e])=>link(key,t(r,e),key===id)).join('')}
  </div>
  <select class="guideSelect" aria-label="${t('Выберите тему','Choose a topic')}">
    ${topics.map(([key,,r,e])=>`<option value="${key}" ${key===id?'selected':''}>${t(r,e)}</option>`).join('')}
  </select>
  <section class="guideArticle"><div class="guideTitle"><h2>${t(ru,en)}</h2>${go(id)}</div>
  ${instructions(id)}${picture(id)}</section></div>`
}
export function guide(){
  const topic=topics.find(([id])=>id===guideTopic())
  return `<div class="guide" translate="no"><div class="guideBar">
    <div>${link('',t('Кратко','Quick start'),!topic)}${link(topic?.[0]||'capital',t('Подробно','Detailed guide'),!!topic)}</div>
    <small>${t('На снимках — примеры. Нажмите на изображение, чтобы увеличить.','Screenshots use sample data. Select an image to enlarge it.')}</small></div>
    ${topic?detailed(topic):brief()}
    <dialog id="guideZoom"><button type="button" aria-label="${t('Закрыть','Close')}">${icon('close')}</button><img alt=""></dialog></div>`
}
export function mountGuide(){
  const root=document.querySelector('.guide'),zoom=root.querySelector('dialog')
  const select=root.querySelector('.guideSelect')
  if(select)select.onchange=()=>openGuide(select.value)
  root.onclick=e=>{
    const anchor=e.target.closest('a[data-guide]')
    if(anchor&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
      e.preventDefault()
      openGuide(anchor.dataset.guide)
    }
    const shot=e.target.closest('.guideShot')
    if(shot){
      const image=shot.querySelector('img')
      zoom.querySelector('img').src=image.src
      zoom.querySelector('img').alt=image.alt
      zoom.setAttribute('aria-label',image.alt)
      zoom.showModal()
    }else if(e.target.closest('#guideZoom'))zoom.close()
  }
}
