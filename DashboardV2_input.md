**Objective: Help merchants better understand how Shuffle customers, so that they feel confident in the impact of working with Shuffle, and so that they have better information to run their business**

- **Today:** We provide the following [information to Merchants](https://shuffle-merchant-dashboard.lovable.app/?linkID=falafale%20ltdVGZAU) via our “V1” Analytics Dashboard.
    - **Reward meal progress:** Reward meals total, elapsed and remaining
    - **Shuffle impact:** Investment - COGS from serving new customers - missed revenue from existing customers
    - **Performance by brand:** Number & value by new vs existing vs reactivated, change in existing customer AOV
- [Initial analysis of Tenzo data](https://docs.google.com/spreadsheets/d/1tw4UDmXIlWDK9I5CQEkZlz_Ri60AKOW3zLwGfXIwjaI/edit?usp=sharing) for Maray gives us an idea of what a merchant may see from this data:
    - Shuffle is a small % of customer numbers and sales: 0.7% of Maray Liverpool sales, 3.2% of Maray Manchester
    - Shuffle customers have lower AOV than average customers: 0.88 of Maray Liverpool, 0.65 of Maray Manchester
    - Reconciliation requires complex matching logic and can not be comprehensive with current db logic
        - 53% of transactions can be matched based on looking for same value and day (and accepting spend divided by covers, rounded up or down). 90% of these are unique matches
        - If a 5 day delay is accepted, 69% of transactions can be matched, but the unique match rate drops to 81%
        - If we improve our db processing logic (eg, update bookingDateTime when we receive up to date transaction information) we may increase matches. This is not guaranteed as POS data is also point in time (assumption!!).
- **Goal of V2 dashboard:** Provide detailed information on Shuffle customer spend, as well as POS data from Tenzo ([via API](https://developers.gotenzo.com/)):
    - Provide a weekly view of reward meals per loan entity, with information on direct debit payments
    - Outline individual Shuffle sales to understand order value & timing, and new/existing/reactivated status
    - Provide initial Tenzo POS integration - showing % of total daily sales, and comparing AOV of Shuffle vs all customers

**How we’ll do this:**

- Add tabs to the merchant dashboard, so that they can more easily switch between different views:
    - “Home page”: shows: (1) reward meal progress, (2) total Shuffle impact and (3) preapproved borrowing
        - Reward meal progress will be shown weekly, along with an indication of whether direct debits are issued, in progress, or completed. Direct debit information can be downloaded from GoCardless daily.
            - This was requested by the Junkyard Golf owners. Showing information weekly also makes it easier to understand the speed at which reward meals are consumed, and helps merchants plan ahead. Given direct debits are a key pain point, this is critical information to have on the “home page”.
            - Direct debits in GoCardless can be:
                - “Submitted” (show as “Charged, not received by Shuffle”)
                - “Failed” (show as “Failed”)
                - “Paid out” (show as ”Received by Shuffle”)
                - “Confirmed” (show as “Charged, not received by Shuffle”)
                - “Cancelled” (show as “Cancelld”)
            - The direct debit charges are not always the same as the meals redeemed in a week. For example, some merchants have a cap (Common and Co Manchester, aka Nell’s Pizza). This capped direct debit covers a larger value of reward meals that week. Others have had unusual initial arrangements, such as paying alternative direct debit entities, that have later had to be manually adapted.
            - Once we get better at forecasting GMV per merchant, we might even show what this is expected to be. At this stage we may also forecast the total loan duration. This is not in the V2 scope but is a clear next step.
        - Currently we hardcoded pre-approved loans to show no pre-approved loans for any merchants, and the button to access more lending pushed merchants to send an email to Ollie. Once we are  confident in our pre-approved loan process we can (1) show pre-approved loans, and (2) automate the approval process. This is not in V2 scope.
    - “Brand performance”: This will be on its own page, and upgraded to show more detailed information
        - A new component at the top of the page will show a tab per brand, with summary information. These tabs can be selected to see monthly and daily Shuffle transaction information.
        - Below this, is a comparison of all-time average order value for existing customers, a graph with total Shuffle meal value per month, as well as a graph with % of existing vs reactivated vs new customers per month.
            - This is largely existing, but is tweaked - the graph with value per month wouldn’t show split between existing vs reactivated vs new, while the graph with % split is out of 100%. Only the split in value is relevant to impact, and showing a split of 100% better communicates monthly changes than absolute values. This simplifies the information we show to merchants in the top level charts.
        - In addition, users will be able to click on a month to see line item data for that month. This will be organised by day, with a comparison with Tenzo data shown in the daily summary.
            - Showing a daily comparison with Tenzo removes the issue of reconciliation short term - while the daily summary won’t be the exact same transactions, it provides a rough indication of turnover %.
            - We can also show the AOV of Shuffle vs Tenzo customers in here. This is not a positive analysis in the Maray case, but it’s also not negative - though we are increasing AOV of the Shuffle customers going to Maray, we do not have their best customers on Shuffle. If / when we are better at attracting high AOV customers, this comparison should improve.
            - Once we get better at reconciliation (eg - either we develop a better algorithm to match transactions, that uses information such as customer name that aren’t used in the current analysis, or we are better able to reconcile due to higher quality information in Shuffle db) - we can show richer data on Shuffle txns based on the POS.

Future work, not for V1:

- Currently we have a dashboard per loan entity (eg Bigger Boat Leisure main loan, and Junkyard Golf loan, are separate). This makes it easier to report progress per loan, but means some Owners need to look at multiple dashboards to understand their progress. Eventually, we’ll want one dashboard per Owner, with the ability to see multiple loan entities. This is a V2.
- Adding Pre-approved loans can happen independently of the above steps. Once we show accurate pre-approved loans and expect merchants to interact with this, we can make the next steps better link to journeys to get more information from merchants (particularly given planned enhancements such as Merchant Open Banking).
- Separate to reconciliation - we can become the entry point of choice for merchants to see POS data (rather than Tenzo, or their POS provider). This might include better recommendations to merchants on best-selling items, pricing, and more. It is possible for Shuffle to be better than other options as we can access POS data across several merchants, and because we have deeper information on consumer spend than a pure POS data aggregator.