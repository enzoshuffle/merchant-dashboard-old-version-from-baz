**Contents**
- Tenzo metrics - the metrics the user will see. This may be created from raw data
- User Experience - how the user will experience the comparison, and be able to interact with the data

**Tenzo metrics**
- (Core) LastDaySales: Total sales value for the previous day 
- (Comparison) LastDaySales_1Week: The sales value for the same day as the previous day, in the previous week (eg, if yesterday was a Monday, the Monday last week)
- (Comparison) LastDaySales_8Weeks: The average sales value for the same day in the previous 8 weeks (eg a longer term avg)

- (Core) LastDayATV: Average value per sale (see notes below) for previous day
- (Comparison) LastDayATV_1Week: The average value per sale for the same day in the previous week
- (Comparison) LastDayATV_8Weeks: The average value per sale for the same day over the previous 8 weeks

- (Core) LastDaySalesByHour: Per hour sales for the previous day. This is split by 09:00-12:00 [breakfast], 12:00-16:00 [lunch], 16:00-18:00 [early_evening] and 18:00-00:00 [dinner]
- (Comparison) LastDaySalesByHour_1Week: The per hour sales for the same day as the previous day, in the previous week

- (Core) WeekToDateSales: Total sales value for the week to date (starting Monday)
- (Comparison) WeekToDateSales_1Week: The sales value for the previous week to date (eg, same number of days)
- (Comparison) WeekToDateSales_8Weeks: The average sales value for the previous 8 weeks to date (eg, same number of days)

- (Core) WeekToDateSalesByDay: Sales value per day of week, for the current week to date
- (Comparsion) WeekToDateSalesByDay_1Week: Sales value for each day of the last week to date

- (Core) WeekToDateATV: The average value per sale for the week to date (starting Monday)
- (Comparison) WeekToDateATV_1Week: The average value per sale for the previous week to date
- (Comparison) WeekToDateATV_8Weeks: The average value per sale for previous 8 weeks to date


**User Experience**
- In the "Overview" section, the user will see a row of toggles, under which are two cards
- The toggles are (1) a selection between "Yesterday" and "This Week", and (2) a dropdown where the user can select locations to filter
- If "Yesterday" is selected, the first card (title: "Metrics") will show the core metrics LastDaySales and LastDayATV, along with (smaller and next to these) an absolute and percentage difference to the comparison metrics. The second card (title "Breakdown") should show a graph of LastDaySalesByHour (label: Last Day) and LastDaySalesByHour_1Week (label: Last Week)
- If "This Week" is selected, the first card ("Metrics") will show core metrics WeekToDateSales, and WeekToDateATV, as well as the comparison metrics next to this. The second graph should show a graph of WeekToDateSalesByDay (label: This Week) and WeekToDateSalesByDay_1Week (label: Last Week)

**Data Notes**
All sales include VAT, service charge, back comps/staff meals, back promos/discounts