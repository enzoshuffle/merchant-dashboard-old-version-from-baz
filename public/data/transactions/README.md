# Transactions Data Folder

This folder contains transaction data for the Reward Meals feature.

## Structure

- `{brand_name}_transactions.csv` - Transaction data for each brand

## File Format

Each CSV file should contain transaction data with the following columns:
- ID: Unique transaction identifier
- Account ID: Customer account identifier  
- Name: Customer name
- Amount: Transaction amount
- Discount: Discount applied
- Transaction information: Description of the transaction
- Credit debit indicator: Debit/Credit
- Created at: Transaction timestamp
- City ID: City identifier
- Date: Transaction date
- Time: Transaction time
- Week Number: Week number for the transaction
- Merchant ID: Merchant identifier
- Location: Transaction location

## Example

```
ID,Account ID,Name,Amount,Discount,Transaction information,Credit debit indicator,Created at,City ID,Date,Time,Week Number,Merchant ID,Location
3022025210210913980010000-0216TP0000000000039170000000000039170000000000))),86e61a25-6f41-4874-a9b7-4fe2b9206f60,Nick White,39.17,0.2,Maray Manchester Manchester      GB,Debit,2025-07-30T03:08:23.722Z,8de2fc62-151c-4849-9390-b3345a496868,30-07-2025,03:08:23,31,Maray,Manchester
```

## Usage

The Reward Meals feature will:
1. Load transaction data from this folder based on brand name
2. Use existing merchant mapping to connect brands to merchants
3. Aggregate transactions by brand for each merchant
4. Calculate reward meal metrics
5. Display the data in the dashboard with graceful fallbacks if data is missing

## Brand to Merchant Mapping

The system uses existing merchant mapping to connect brands to their parent merchants. For example:
- `maray_transactions.csv` → Falafale LTD (via existing mapping)
- `the_one_oclock_gun_transactions.csv` → Falafale LTD (via existing mapping)
