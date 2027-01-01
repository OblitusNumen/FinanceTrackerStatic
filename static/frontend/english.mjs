// Display strings only. Dataset keys, form values and spreadsheet contents stay canonical.
const messages=`
Даты|Dates
По языку|Locale
Системный|System
Открыть календарь|Open calendar
Автосохранение|Autosave
Суммарный денежный поток|Total cash flow
Укажите сумму от 0 ₽ с точностью до копейки|Enter a nonnegative amount with up to two decimal places
Финансы|Finance
Личные финансы|Personal finance
Капитал и инвестиции|Wealth and investments
Инструменты|Tools
Настройки|Settings
Локальные данные|Local data
Обзор|Overview
Операции|Transactions
Денежный поток|Cash flow
Бюджет|Budget
Цели и фонды|Goals and funds
Капитал|Net worth
Портфель|Portfolio
Ребалансировка|Rebalancing
Данные|Data
Показатели|Metrics
Числа|Numbers
Язык|Language
Сегодня|Today
Аналитика|Analytics
Режим обзора|Overview mode
Вид обзора|Customize
Остатки на сегодня|Today's balances
Основные показатели|Key metrics
Мини-графики|Sparklines
Остатки капитала|Balances
Графики капитала|Net worth charts
Показать всё|Show all
Последние операции|Recent transactions
С начала месяца по|Month to date through
Остаток бюджета|Remaining budget
в день|per day
включая сегодня|including today
Запас операционного потока|Operating surplus
Дефицит операционного потока|Operating shortfall
Сверх нормы сбережений|Above the savings target of
Не хватает до нормы|Below the savings target of
дохода|of income
от доходов|of income
Расчёт чистой ликвидности|Net liquidity calculation
Как пользоваться|How to use
Чистая ликвидность|Net liquidity
Экстраполяция по снимку на|Extrapolated from
По снимку на|Snapshot as of
Нет снимка на эту дату|No snapshot for this date
Операционный поток|Operating cash flow
операционный поток|operating cash flow
Доходы|Income
Расходы|Expenses
доходы|income
расходы|expenses
Норма сбережений|Savings rate
Покрытие расходов капиталом|Expense coverage by investments
Полное покрытие|Full coverage
Нет расходов для расчёта|No expenses
Цель|Target
Цель позиции|Position target
цель|target
Порог|Threshold
Потрачено|Spent
План на месяц|Monthly plan
План на следующий месяц|Next month's plan
Прогноз расходов|Projected spending
Вне плана|Unplanned
Остаток с учётом внеплановых|Left after unplanned expenses
До конца месяца|Until month end
Сегодня последний день месяца|Today is the last day of the month
день|day
дня|days
дней|days
План на месяц не задан|No monthly plan
Не задан|Not set
Можно купить|Ready to buy
Пока нет доступных покупок|No purchases ready yet
Нет активных целей|No active goals
Взносы за месяц|Monthly contributions
Баланс фондов|Fund balance
Накоплено по целям|Saved for goals
Открыть бюджет|Open budget
Открыть денежный поток|Open cash flow
Открыть капитал|Open net worth
Открыть операции|Open transactions
Открыть портфель|Open portfolio
Открыть цели и фонды|Open goals and funds
Год|Year
Квартал|Quarter
Месяц|Month
Свой период|Custom range
Календарный|Calendar
Скользящий|Rolling
Границы периода|Period boundaries
Изменение капитала|Net worth change
Переоценка|Revaluation
Поток от капитала|Investment cash flow
На снимке|At snapshot
Снимок на|Snapshot as of
Нет фактического снимка|No actual snapshot
Финансовый капитал|Financial wealth
оценка на|estimated on
Оценка на|Estimate as of
Свободные средства|Available cash
Всего долгов|Total debt
На цели|Reserved for goals
Остаток|Remaining
Обеспечено|Funded
Нет резервов|No reserves
План взносов за месяц|Planned contributions
Нет доступных покупок|No purchases ready
Ещё|More
в разделе целей|in goals
Месяц завершён|Month complete
Дней до конца месяца|Days left in month
Доходы и расходы|Income and expenses
Итоги|Summary
Вид графика|Chart type
Структура портфеля|Portfolio allocation
По текущим ценам портфеля|At current portfolio prices
Общий капитал|Total net worth
Снимки|Snapshots
Экспоненциальный тренд|Exponential trend
Экстраполяция|Extrapolation
Интерполяция|Interpolation
Оценка|Estimate
Тренд|Trend
месяцев по|months through
месяцев|months
из|of
тыс|k
млн|M
млрд|B
Дата|Date
Сумма|Amount
Категория и комментарий|Category and note
Счёт|Account
Переводы|Transfers
Перевод|Transfer
Операция|Transaction
Операций|Transactions
Вид операций|Transaction view
Вклады и инвестиции|Deposits and investments
На вклад или в инвестиции|To savings or investments
Обратно на счёт или карту|Back to bank account or card
На счёт или карту|To bank account or card
Направление|Direction
Банк, вклад или брокер|Bank, deposit or broker
В расчёте|Included
Будущий|Future
Учтён|Included
До снимка|Before snapshot
Нет снимка|No snapshot
Для расчёта ликвидности нужен снимок капитала|Add a snapshot to calculate liquidity
В расчёт входят переводы с даты снимка по сегодня|Includes transfers from the snapshot date through today
Переводы между картами и погашение кредитки можно пропустить|Skip transfers between cards and credit card repayments
Здесь появятся переводы на вклады, брокерские счета и обратно|Transfers to and from deposits and brokerage accounts will appear here
При закрытии вклада укажите всю сумму, поступившую на счёт, включая проценты|When a deposit matures, enter the full payout including interest
Все|All
Всё|All
Поиск по операциям|Search transactions
За всё время|All time
За месяц|This month
Фильтры|Filters
Расходы с возвратами|Expenses including refunds
Тип|Type
Тип операции|Transaction type
Доход внешний|External income
Доход на капитал|Investment income
Расход на капитал|Investment expense
Расход|Expense
Уменьшение расхода|Refund
Категория|Category
Выберите категорию|Select a category
Комментарий|Note
С|From
По|To
От|From
До|To
На|As of
Сбросить|Reset
Сортировка|Sort
По убыванию|Descending
По возрастанию|Ascending
по возрастанию|ascending
по убыванию|descending
Исходный порядок|Original order
Вернуть исходный порядок|Restore original order
Сумма операции без знака типа|Unsigned transaction amount
Изменить|Edit
Удалить|Delete
Сохранить|Save
Сохранено|Saved
Запись удалена|Entry deleted
Удалить запись|Delete entry
Отмена|Cancel
Нет записей за этот период|No entries for this period
Нет данных|No data
Всё время|All time
Доходы от капитала|Investment income
Расходы на капитал|Investment expenses
Сбережения и покрытие расходов капиталом|Savings and expense coverage by investments
Итого|Total
Всего|Total
По дням|Daily
По категориям|By category
Показатель|Metric
После расходов|After expenses
Развернуть всё|Expand all
Свернуть всё|Collapse all
Горизонтальная прокрутка отчёта|Scroll report horizontally
по месяцам|by month
Отрицательные суммы учтены в итоге|Negative amounts are included in the total
Секторы показывают положительные суммы|Slices show positive amounts
Нормативные сбережения|Required savings
В пределах плана|Within budget
Без расходов вне плана|Excluding unplanned expenses
План|Plan
план|plan
Факт|Actual
факт|actual
Исполнение|Progress
Использовано|Used
Осталось дней|Days left
Осталось|Remaining
Сбережения за месяц|Monthly savings
Изменение фондов|Change in funds
Расходы по дням|Daily spending
Расходы по бюджету|Budgeted expenses
Расходы вне плана|Unplanned expenses
По статьям|By budget item
План и факт по статьям|Planned and actual spending
Статья|Item
Статья бюджета|Budget item
Средний план|Average budget
Средние расходы|Average spending
Итого по бюджету|Budget total
Итого по плану|Total planned
Общий план|Total budget
Всего расходов|Total expenses
Остаток с учётом внеплановых расходов|Remaining after unplanned spending
Использовано с учётом внеплановых расходов|Used including unplanned spending
История бюджета|Budget history
Редактирование плана|Edit budget plan
Лимит расходов|Spending limit
Лимит исчерпан|Limit reached
Лимит на следующий месяц|Next month's limit
Лимит расходов на выбранный месяц|Spending limit for selected month
Месяцев с планом|Months with a plan
С планом|With a plan
С внеплановыми|Including unplanned
Завершённые месяцы|Completed months
Перерасход|Overspent
План на|Plan for
План в месяц|Monthly plan
На следующий месяц|Next month
Расходы в месяц|Monthly expenses
Запас к плану|Budget headroom
Использовано меньше|Used less than
Использовано от|Used from
до|to
Ровно|Exactly
Менее|Less than
Сверх плана|Over budget
Ниже темпа|Below pace
Прошло|Elapsed
прошло|elapsed
месяца|of the month
Прошлые|Previous
мес|mo
За|Over
в среднем|on average
За весь период|Entire period
За все месяцы с планом|All budgeted months
Показатель по статьям|Metric by budget item
План минус расходы|Budget minus spending
Отрицательная сумма означает перерасход|A negative amount means overspending
Расходы за вычетом возвратов|Expenses net of refunds
Учитывать текущий месяц|Include current month
По среднему доходу за|Based on average income over
Поток за вычетом нормативных сбережений|Cash flow less required savings
Баланс и резервы|Balance and reserves
Важность|Priority
Взнос в месяц|Monthly contribution
Взносы по целям|Goal contributions
Движение средств|Cash movements
До начала месяца|Before month start
взнос за месяц|monthly contribution
За вычетом резервов на цели|After goal reserves
Завершить|Complete
Изменение фондов плюс покупки по целям|Change in funds plus goal purchases
Не хватает|Shortfall
Итого по целям|Total for goals
Итого по архиву|Completed goals total
Конец накопления|Funding date
Копим|Saving
На конец периода|At period end
На начало|Opening balance
Уже отложено|Already saved
Плановые взносы|Planned contributions
Снято с резерва|Released from reserves
Накоплено|Saved
стоимость|cost
можно купить|ready to buy
Обычная|Normal
Высокая|High
Низкая|Low
Пауза в днях|Waiting period in days
Пауза с даты добавления|Wait after adding
Пауза до|Wait until
Покупки по целям|Goal purchases
Пополнение по месяцам|Monthly contributions
Привязать расход|Link expense
Сбережения и фонды|Savings and funds
Статус|Status
Целевая норма сбережений|Target savings rate
Цели|Goals
Цели и покупки|Goals and purchases
Выполненные цели|Completed goals
Ждёт очереди|In queue
Не хватает в фондах|Insufficient funds
Куплено|Purchased
Дата покупки|Purchase date
Начало взносов|Contributions start
Дата добавления|Date added
Вернуть в активные|Reopen
дн|days
Годовой темп|Annualized rate
общий|total
финансовый|financial
Дата снимка|Snapshot date
Добавить снимок|Add snapshot
Долги|Debt
Изменение|Change
Изменение за день|Daily change
Изменение за месяц|Monthly change
Изменить дату|Edit date
Имущество|Property
Имущество за вычетом ипотеки|Home equity and other property
История структуры|Allocation history
Исходные данные|Source data
Накопленная переоценка|Cumulative revaluation
Настроить группы|Configure groups
Операционный поток в день|Daily operating cash flow
Операционный поток за месяц|Monthly operating cash flow
Переоценка в день|Daily revaluation
Переоценка за месяц|Monthly revaluation
Последний факт|Latest actual
Поток от капитала в день|Daily investment cash flow
Поток от капитала за месяц|Monthly investment cash flow
Прирост в день|Daily growth
Прирост в среднем за месяц|Average monthly growth
Прирост с прошлого снимка|Growth since last snapshot
Расчётные показатели|Calculated metrics
Снимки на начало дня|Start-of-day snapshots
Снимок|Snapshot
Снимок для диаграмм|Chart snapshot
Снимок капитала|Net worth snapshot
Структура капитала и долгов|Asset and debt allocation
Чистые активы|Net assets
Группа|Group
Статьи|Items
Активы|Assets
Актив|Asset
активов|assets
актив|asset
Вручную|Manual
Для расчёта ребалансировки|For rebalancing
Добавить|Add
Добавить в портфель|Add to portfolio
Добавить сюда|Add here
Доля|Weight
Исключить из ребалансировки|Exclude from rebalancing
Включить в ребалансировку|Include in rebalancing
Лоты|Lots
Размер лота|Lot size
Металлы|Metals
Есть вложенные уровни|Contains more levels
Московская биржа|Moscow Exchange
Название|Name
Название, тикер или категория|Name, ticker or category
Найденные активы|Matching assets
Нет обновлений|No updates
Обновить|Refresh
Обновить цены|Refresh prices
Обновить цены вручную|Update prices manually
Отклонение|Deviation
Отменить|Undo
По цели|Target value
Повторить|Redo
Позиции портфеля|Holdings
Позиция|Position
Поиск по активам портфеля|Search holdings
Пополнение для ребалансировки|Rebalancing deposit
Пополнение|Deposit
пополнение|deposit
Развернуть всю ветку|Expand branch
Свернуть всю ветку|Collapse branch
Стоимость|Value
Стоимость портфеля|Portfolio value
Структура портфеля по уровням|Allocation by level
Факт и цель|Actual vs target
Целевая доля в группе|Target weight in group
Цель достигнута на|Target reached
Цель портфеля|Portfolio target
Цена|Price
в группе|in group
в портфеле|in portfolio
Тикер|Ticker
Составной актив|Composite asset
Собственный актив|Custom asset
Акция или фонд|Stock or fund
Облигация или группа|Bond or group
Драгоценные металлы|Precious metals
Фьючерс|Future
Опцион|Option
Структура|Allocation
Родитель|Parent
Источник|Source
Режим торгов|Trading board
Последний день торгов|Last trading day
Блокировка ребалансировки|Rebalancing lock
Страйк|Strike
лот|lot
шт|units
лота|lots
лотов|lots
Лотов|Lots
До цели|Gap to target
До цели после сделки|Gap after trade
База расчёта|Calculation basis
Близость к цели|Target alignment
Действие|Action
До сделок|Before trades
Как рассчитываются сделки|How trades are calculated
Как читать показатели|How to read the metrics
Купить|Buy
Продать|Sell
Факт и цель по позициям|Actual vs target by position
Не распределён|Unallocated
Параметры портфеля|Portfolio settings
Параметры расчёта|Calculation settings
Покупки|Purchases
Пополнение общее с портфелем|The deposit is shared with the portfolio
Заявки не отправляются|No orders are placed
После|After
После сделок|After trades
Прогноз|Forecast
Продажи|Sales
Рассчитать и сохранить|Calculate and save
Режим ребалансировки|Rebalancing mode
Рекомендуемые сделки|Recommended trades
С продажами|Allow sales
Сокращение позиций|Reductions
Сравнить позиции с целью|Compare holdings with targets
Сумма сделки|Trade amount
Текущая позиция|Current position
Только докупка|Buy only
Увеличение позиций|Additions
Группы и правила капитала|Net worth groups and rules
Данные с табуляцией|Tab-separated data
Загрузить JSON|Import JSON
Избранные показатели|Favorite metrics
Категории операций|Transaction categories
Копировать всё|Copy all
Копировать выделенное|Copy selection
Копировать таблицу|Copy table
Наборы графиков|Chart presets
Отменить правки|Discard changes
Переводы по вкладам и инвестициям|Deposit and investment transfers
План бюджета|Budget plan
Раздел данных|Data section
Связь категорий со статьями бюджета|Category to budget item mapping
Связь с целью|Goal link
Скачать весь JSON|Download full JSON
Скачать TSV|Download TSV
Скачать CSV|Download CSV
Загрузить CSV|Import CSV
Снимки капитала|Net worth snapshots
Строк данных|Data rows
Строка|Row
Столбец|Column
Таблица|Table
Текст TSV|TSV text
Удалить строку|Delete row
Удалить столбец|Delete column
Формулы показателей|Metric formulas
JSON раздела|Section JSON
Весь JSON|Full JSON
Весь набор данных|Entire dataset
Редактор JSON|JSON editor
Есть несохранённые изменения|Unsaved changes
Сначала сохраните или отмените изменения|Save or discard your changes first
В избранное|Add to favorites
Убрать из избранного|Remove from favorites
Избранное|Favorites
Выделение|Select
средняя кнопка для сдвига|middle button to pan
Группы капитала|Net worth groups
Добавить график|Add series
Доступно в фондах|Available in funds
Заменить основной график|Replace primary series
Использовано бюджета без внеплановых расходов|Budget used excluding unplanned expenses
Использовано с внеплановыми расходами|Budget used including unplanned expenses
Линейный тренд|Linear trend
Наборы|Presets
Осталось накопить по целям|Still needed for goals
Остаток с внеплановыми расходами|Remaining after unplanned expenses
Переключить шкалу и заменить все графики|Switch scale and replace all series
План по статьям|Budget by item
План расходов за месяц|Monthly spending plan
По месяц|End month
Поиск по всем группам|Search all groups
Поиск показателя|Search metrics
Потяните для изменения масштаба времени|Drag to scale time
Потяните для изменения масштаба значений|Drag to scale values
Применить|Apply
Произвольный период|Custom range
Профицит / дефицит взносов|Contribution surplus / shortfall
Расходы по статьям|Spending by item
Ряды|Series
С месяца|Start month
Сбросить масштаб|Reset zoom
Сдвиг|Pan
Сделать основным|Make primary
Сохранить набор|Save preset
Сохранить текущие ряды и тренды|Save current series and trends
Среднее за всю историю|All-time average
Среднее|Average
Статьи капитала|Net worth items
Стоимость активных целей|Cost of active goals
Формула|Formula
Основной|Primary
Код показателя|Metric ID
Единица|Unit
Новый показатель|New metric
Изменить показатель|Edit metric
Показатель изменён|Metric updated
Показатель удалён|Metric deleted
Показатель добавлен|Metric added
Добавить показатель|Add metric
Выберите из списка|Choose from list
Приблизить|Zoom in
Снять выделение|Clear selection
3 г|3Y
1 г|1Y
6 м|6M
3 м|3M
Закрыть|Close
Назад|Back
Вперёд|Forward
Недостаточно данных|Insufficient data
Сохранить изменения|Save changes
Отменить несохранённые изменения таблицы?|Discard unsaved spreadsheet changes?
Название статьи|Item name
Название набора графиков|Chart preset name
Заменить строки в редакторе? Файл изменится только после сохранения.|Replace rows in the editor? The file will only change when saved.
Столбцы разделены табуляцией, строки — переносом.|Tabs separate columns and line breaks separate rows.
Выделите нужный текст и нажмите Ctrl+C.|Select text and press Ctrl+C.
Вставляйте из таблицы через Ctrl+V.|Paste from a spreadsheet with Ctrl+V.
При сохранении оставьте заголовки.|Keep the headers when saving.
Дата — ГГГГ-ММ-ДД или ДД.ММ.ГГГГ.|Use YYYY-MM-DD or DD.MM.YYYY.
Знак операции определяется типом.|The transaction type determines the sign.
Стрелки влево и вправо перемещают между ячейками.|Use the left and right arrows to move between cells.
Нажмите заголовок для сортировки.|Click a column header to sort.
Третий клик вернёт исходный порядок.|Click a third time to restore the original order.
Вставка из Excel — Ctrl+V.|Paste from Excel with Ctrl+V.
Доли в JSON указываются от 0 до 1.|Use weights from 0 to 1 in JSON.
Даты в формате ГГГГ-ММ-ДД.|Dates use YYYY-MM-DD.
Изменение общего капитала — разница снимков на первые числа соседних месяцев. Прочерк означает, что нет пары снимков.|The change in total net worth compares the first days of consecutive months. A dash means one or both snapshots are missing.
Выберите месяц вверху страницы — он закрепится слева. Нажмите сумму или прочерк для правки. Изменения сохраняются автоматически. Очистите поле, чтобы убрать лимит.|Select a month at the top to pin it on the left. Click an amount or dash to edit. Changes save automatically. Clear the field to remove the limit.
Для статьи считаются месяцы с положительным лимитом. Для итога — месяцы с заданным бюджетом.|Items include months with a positive limit. Totals include months with a budget.
Серый сектор — остаток. Красная дуга — перерасход. Метка на кольце показывает, какая часть текущего месяца прошла.|Gray shows the remaining budget. The red arc shows overspending. The marker shows how much of the month has passed.
Цвет показывает долю использованного плана. За историю сравниваются общие расходы и общий план за одни и те же месяцы.|Color shows the share of the budget spent. Historical totals use spending and budgets for the same months.
Если план на выбранный месяц отличается от обычного взноса, он указан под суммой. Штриховка показывает плановый взнос. У доступных к покупке целей вся полоса сплошная.|When the plan differs from the regular contribution, it appears below the amount. Hatching shows planned contributions. Ready-to-buy goals have a solid bar.
Среди накопленных целей первыми идут более важные, затем раньше накопленные. При равенстве — с более ранним началом, затем более дорогие. Если денег не хватает, очередь останавливается.|Fully funded goals are ranked by priority, then by funding date, earlier start date and higher cost. The queue stops at the first unaffordable goal.
Норма действует с первой операции. Баланс начинается с нуля. Факт по взносам — изменение фондов плюс покупки по целям. Красным выделены факт ниже плана и накопления сверх баланса фондов.|The rate applies from the first transaction. The balance starts at zero. Actual contributions equal the change in funds plus goal purchases. Red marks contributions below plan or reserves above the available balance.
Активы показаны по группам и статьям. Красная дуга снаружи показывает долю долгов в активах.|Assets are grouped by category and item. The outer red arc shows debt as a share of assets.
Долги показаны ниже нуля. Выберите столбец, чтобы обновить диаграммы за эту дату.|Debts appear below zero. Select a column to view charts for that date.
Снимки на начало дня. Нажмите сумму, чтобы изменить её, или карандаш рядом с датой, чтобы изменить дату.|Snapshots show start-of-day balances. Click an amount to edit it or the pencil to change the date.
Среднемесячные суммы рассчитаны между соседними снимками с учётом долей календарных месяцев. Накопленная переоценка отсчитывается от первого снимка. Свободные средства — ликвидный остаток на дату снимка с учётом кредитки. Годовой темп в заголовках групп рассчитан от первого снимка.|Monthly averages account for partial calendar months between snapshots. Cumulative revaluation and annualized rates start at the first snapshot. Available cash includes credit card debt.
Шкала увеличена до диапазона изменений. Пунктир отмечает промежуточный капитал после каждого шага.|The scale fits the range of changes. Dotted lines show net worth after each step.
Внешняя дуга отмечает скрытые уровни. Нажмите на сектор, чтобы их открыть.|The outer arc marks hidden levels. Click a segment to explore.
Нажмите на значение для правки. Enter или выход из поля сохраняет его. Меняется только выбранная доля.|Click a value to edit. Press Enter or leave the field to save. Only the selected weight changes.
Отклонение = стоимость позиции − сумма по цели. Минус означает недобор, плюс — превышение цели.|Deviation = position value − target amount. Negative means underweight, positive means overweight.
«До цели» и «До цели после сделки» показывают разницу между целью и стоимостью позиции до и после рекомендованных сделок. Плюс означает недобор, минус — избыток. Проценты считаются от текущей стоимости позиции. Для составного актива оба значения относятся ко всей группе. При нулевой стоимости процент не рассчитывается.|The gaps show target minus position value before and after the recommended trade. Positive means underweight, negative means overweight. Percentages use the current value of the position or composite group. They are omitted for a zero position.
Близость к цели равна 100% минус сумма недоборов в процентах от стоимости портфеля с пополнением. Для обоих расчётов база одна. Нераспределённые деньги не закрывают недобор. Составной актив учитывается один раз.|Alignment is 100% minus total shortfalls as a percentage of portfolio value including the deposit. Both calculations use the same base. Unallocated cash does not reduce shortfalls. Composite assets count once.
В составном активе цель общая. Покупки начинаются с самой дешёвой бумаги, продажи — с самой дорогой. Сравнивается цена одной бумаги. Для биржевых позиций учитываются целые лоты. Шаг для позиций без лотов — 0,01 ₽. Для срочных инструментов рассчитывается изменение капитала в рублях. Комиссии и налоги не учтены.|Composite holdings share a target. Buy the cheapest security first and sell the most expensive first, by unit price. Exchange trades use whole lots. Other holdings use a kopeck increment. Derivatives use changes in capital in rubles. Taxes and fees are excluded.
На диаграмме «Факт и цель по позициям» длина дуги показывает целевую долю позиции во всём портфеле. При переключении меняется только толщина — выполнение цели с учётом пополнения. Пунктирное кольцо отмечает 100%. Позиции с нулевой целью вынесены под диаграмму. Их доля рассчитана от стоимости портфеля с пополнением.|Arc length shows the target weight in the portfolio. Thickness shows progress toward the target including the deposit. The dashed ring marks 100%. Zero-target positions appear below the chart with weights based on the portfolio including the deposit.
Стрелка идёт от отклонения перед сделкой к отклонению после неё. Центр — цель. Слева недобор, справа избыток. Шкала в рублях одинакова для всех строк. Наведите на стрелку, чтобы увидеть суммы.|The arrow shows the deviation before and after the trade. The center marks the target. Left indicates underweight and right indicates overweight. All rows use the same ruble scale. Hover for amounts.
Цель позиции равна стоимости портфеля с пополнением, умноженной на целевые доли всех уровней её ветки. Деньги распределяются между ветками по недобору. Закрытый замок исключает покупки и продажи, сохраняя позицию в общей стоимости.|The position target is the portfolio value including the deposit multiplied by the target weights along its branch. Funds follow branch shortfalls. Locked holdings count toward the total but cannot be traded.
Сбережения и покрытие|Savings and coverage
Категории|Categories
Превышение плана|Over budget
К статьям|View items
К позициям|View holdings
С учётом внеплановых расходов|Including unplanned expenses
Добавить в|Add to
Переместить|Move
Раскрыть|Expand
Свернуть|Collapse
Кольца показывают до трёх уровней|Rings show up to three levels
Нажмите на категорию, чтобы открыть её состав|Click a category to see its holdings
Нажмите на сектор, чтобы открыть его состав|Click a slice to explore its contents
В темпе месяца или опережение менее|On track or ahead by less than
п. п.|pp
Расходы за три предыдущих календарных месяца за вычетом возвратов|Net spending for the three previous months
Доля месячного плана, потраченная по статье|Share of the monthly budget spent on this item
Расходы ниже темпа месяца|Spending below monthly pace
Сумма расходов за месяцы с планом|Total spending in budgeted months
сумма планов за те же месяцы|total budget for those months
число этих месяцев|number of those months
Сумма планов|Total budgets
число месяцев с планом|number of budgeted months
Доля плана|Budget share
График показателей. Стрелки сдвигают график, Home сбрасывает масштаб.|Metrics chart. Use arrows to pan and Home to reset zoom.
Ниже цели|Below target
Ниже нормы|Below target
Выполнено вручную|Completed manually
Фактическая стоимость|Actual cost
Целевая доля|Target weight
Цель в группе|Group target
Загружаем справочник MOEX|Loading the MOEX directory
Название, тикер, ISIN или категория|Name, ticker, ISIN or category
и цель|and target
В темпе или до|On track or up to
Период ещё не начался|This period has not started yet
Пауза перед покупкой, дней|Waiting period before purchase, days
Разрешить продажи (1 или 0)|Allow sales (1 or 0)
Дата обновления котировок|Quotes updated
Категория расхода|Expense category
Минус — на вклад или в инвестиции. Плюс — обратно на счёт, включая выплаченные проценты.|Negative for deposits and investments. Positive for payouts to your account including interest.
Укажите, в какую статью бюджета попадают расходы и возвраты каждой категории.|Choose the budget item for expenses and refunds in each category.
Месяц — ГГГГ-ММ. Пустая ячейка означает отсутствие плана, ноль — нулевой лимит.|Use YYYY-MM. A blank cell means no plan. Zero means a zero limit.
Одна строка — снимок на начало дня. Долги вводите положительными числами.|Each row is a start-of-day snapshot. Enter debts as positive amounts.
Начало взносов — ГГГГ-ММ. Дата добавления — ГГГГ-ММ-ДД.|Contribution start uses YYYY-MM. Date added uses YYYY-MM-DD.
Одна строка на показатель. Для выбора основного ряда и трендов используйте 1 или 0.|One row per metric. Use 1 or 0 for primary series and trends.
1 — прибавить, −1 — вычесть, 0 — исключить. Каждую статью вводите с новой строки в последней ячейке (Shift+Enter). Ипотека учитывается в имуществе.|Use 1 to add, −1 to subtract and 0 to exclude. Enter one item per line in the last cell (Shift+Enter). Mortgages are included in property.
Пример формулы — [income] - [expense]. Единица — ₽ или %. Доли вводите от 0 до 1. Создать формулу можно в «Показателях».|Example formula: [income] - [expense]. Use ₽ or %. Enter ratios from 0 to 1. Create formulas in Metrics.
Для общей цели выберите тип «Составной актив». У его позиций долю оставьте пустой. В «Родитель» укажите ID категории или оставьте поле пустым для верхнего уровня. Доля в группе — от 0 до 100. Для ручной оценки укажите сумму без тикера.|For a shared target choose a composite asset and leave its position weights blank. Use the parent category ID or leave it blank at the top level. Enter group weights from 0 to 100. For manual valuation enter an amount without a ticker.
Тип опциона|Option type
Режим торгов облигаций|Bond trading board
Все выпуски|All issues
Валютный номинал|Foreign currency face value
Поиск MOEX|Search MOEX
Вручную по лотам|Enter lots manually
Общая стоимость|Total value
Название, тикер или ISIN|Name, ticker or ISIN
ОФЗ, номер выпуска, эмитент или ISIN|OFZ, issue number, issuer or ISIN
Код, базовый актив, дата или страйк|Symbol, underlying, date or strike
Код MOEX|MOEX code
Доли других позиций сохранятся. Целевая сумма в группе — 100%.|Other weights stay unchanged. Target weights in a group should total 100%.
Цель задана для всего составного актива.|The target applies to the whole composite asset.
Стоимость позиции|Position value
Цена единицы|Unit price
Цена бумаги|Security price
Цена за грамм|Price per gram
Цена с НКД|Price including accrued interest
Единиц в лоте|Units per lot
Граммов в лоте|Grams per lot
Бумаг в лоте|Securities per lot
Количество лотов|Number of lots
Остальные доли не изменятся.|Other weights will stay unchanged.
Цены всех позиций обновляются через MOEX.|All positions use MOEX quotes.
Введите хотя бы два символа для поиска на MOEX.|Enter at least two characters to search MOEX.
Ищем облигации на MOEX|Searching MOEX bonds
Загружаем цены MOEX|Loading MOEX prices
Обновление|Updating
Введите число с десятичной точкой без разделителей тысяч, например 1234.56|Use a decimal point and no thousands separators, for example 1234.56
Заполните обязательные поля.|Fill in the required fields.
Завершить цель|Complete goal
Изменить выполненную цель|Edit completed goal
Средства на цель снова будут зарезервированы. Журнал операций не изменится.|Funds will be reserved again. The transaction log will stay unchanged.
Покупка учитывается в месяце указанной даты. Журнал операций не изменится.|The purchase counts toward the specified month. The transaction log will stay unchanged.
Можно привязать уже совершённый расход.|You can link an existing expense.
Способ завершения|Completion method
Из операций|From transactions
Название и параметры цели|Goal details
Поиск расхода|Find expense
Поиск по сумме, дате, категории или счёту|Search by amount, date, category or account
Дата и сумма берутся из выбранного расхода.|The date and amount come from the selected expense.
Расходов не найдено. Измените запрос или введите сумму вручную.|No expenses found. Try a different search or enter the amount manually.
Покупка|Purchase
Вручную · без операции|Manual · no transaction
Введённые данные|Input data
Показать ещё|Show more
Вход|Entry
Шаг|Tick size
Цена шага|Tick value
пт.|pts
Введите название|Enter a name
Вставить|Paste
Назад к портфелю|Back to portfolio
Ничего не найдено|No results
Показать|Show
Скрыть|Hide
Вычесть|Subtract
Пропустить|Skip
Прибавить|Add
Удалить группу|Remove group
Группа статьи|Item group
Новая группа|New group
Статьи снимка|Snapshot items
Правила применяются ко всем снимкам. Введите долги положительными суммами.|Rules apply to all snapshots. Enter debts as positive amounts.
При этом бюджете и целевых долях доступных сделок нет.|No trades are available for this budget and these target weights.
Для расчёта сумма долей в каждой группе должна быть 100%. Введённые значения сохранены.|Weights in each group must add up to 100%. Your values are saved.
Набор данных загружен|Dataset imported
Набор сохранён|Preset saved
Нужна хотя бы одна группа|At least one group is required
Нет изменений|No changes
Некорректное число|Invalid number
Заполните ячейку|Fill in this cell
Неизвестный тип операции|Unknown transaction type
Открыть ребалансировку|Open rebalancing
Нет рекомендуемых сделок|No trades recommended
Показано|Showing
План выполнен|Plan met
План перевыполнен на|Target exceeded by
До плана не хватает|Short of target by
Нет плановых взносов|No contributions planned
Без плана|No plan
Нет операций за период|No transactions in this period
Проверьте целевые доли и состав портфеля.|Check the portfolio holdings and target weights.
Увеличить|Increase
Уменьшить|Decrease
Переоценка совпадает с отчётами.|Revaluation matches the statements.
Возможны неучтённые доходы|Possible missing income
Возможны неучтённые расходы|Possible missing expenses
Плюс — возможны неучтённые доходы, минус — неучтённые расходы.|A positive amount may indicate missing income, a negative amount may indicate missing expenses.
Расхождения|Discrepancies
Ошибки формул|Formula errors
Незаполненные сверки|Missing checks
Сверка переоценки|Revaluation check
Формула по отчётам|Broker statement formula
Ввести формулу|Enter formula
Сошлось|Matched
Расхождение|Discrepancy
По отчётам|Statements
Ошибка формулы|Formula error
Отменить изменения формулы?|Discard formula changes?
Нет снимка для сверки за|No snapshot for reconciliation on
Неизвестная ссылка на статью|Unknown item reference
Статья не найдена|Item not found
Используйте точку для дробной части|Use a decimal point
Проверьте формулу и деление на ноль|Check the formula for division by zero
По одной формуле на конечную дату периода. Из переоценки вычитается результат формулы.|One formula per period end date. Its result is subtracted from revaluation.
Остаток на конец − остаток на начало − (пополнения − выводы + дивиденды + купоны − налоги − комиссии + кешбэк).|Closing balance − opening balance − (deposits − withdrawals + dividends + coupons − taxes − fees + cashback).
Сложите результаты по всем счетам. Дробная часть отделяется точкой. Пустое поле удаляет сверку.|Add the results for all accounts. Use a decimal point. Clear the field to remove the check.
`
export const english=new Map(messages.trim().split('\n').map(line=>line.split('|')))
