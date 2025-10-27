# Backend Analytics Scripts

This directory contains Python scripts that process transaction data from multiple sources (PostgreSQL and DynamoDB) to generate comprehensive analytics for merchant dashboards. The scripts work together in a pipeline to clean, analyze, and aggregate transaction data.

## Script Overview

### 1. `cleaned_tnx.py`
**Purpose**: Extracts and cleans transaction data from PostgreSQL database for each merchant.

**Inputs**:
- PostgreSQL database connection (via `db_config.py`)
- Merchant configuration (via `merchant_config.py`)
- Queries the `ObcTransactions`, `ObcBankAccount`, and `User` tables

**Outputs**:
- Creates `backend/csv_results/cleaned_tnx_csvs/{merchant}_cleaned_transactions.csv`
- Contains: accountId, userId, user_created_at, transaction_date, transaction_month, transaction_week, amount

**What it does**:
- Connects to PostgreSQL database
- Queries all transactions for each configured merchant
- Joins transaction data with user creation dates
- Converts amounts to absolute values and standardizes date formats
- Saves cleaned transaction data to CSV files

### 2. `dynamodb_to_csv_batched.py`
**Purpose**: Fetches transaction data from DynamoDB using a batched approach and creates merchant-specific CSV files.

**Inputs**:
- DynamoDB connection and credentials
- Merchant configuration
- Uses `fetch_dynamodb_data_batched.py` and `process_merchant_transactions.py`

**Outputs**:
- Creates `backend/csv_results/all_transactions.parquet` (cached data)
- Creates `backend/csv_results/dynamodb_merchant_csvs/{merchant}_dynamodb_results.csv`

**What it does**:
- Fetches all transactions from DynamoDB in batches to avoid memory issues
- Caches the data in Parquet format for faster subsequent runs
- Processes transactions and creates merchant-specific CSV files
- Handles large datasets efficiently using batched processing
- This data is used to classify users as new/existing/reactivated and to calculate historic AOV

### 3. `join_tnx_with_users.py`
**Purpose**: Joins DynamoDB transaction data with PostgreSQL user information.

**Inputs**:
- `backend/csv_results/dynamodb_merchant_csvs/{merchant}_dynamodb_results.csv`
- PostgreSQL database for user account mapping
- Creates/uses `backend/csv_results/account_user_mapping.csv`

**Outputs**:
- Creates `backend/csv_results/tnx_joined_users_csvs/{merchant}_transactions_with_users.csv`

**What it does**:
- Creates a mapping between account IDs and user IDs from PostgreSQL for better coverage
- Joins DynamoDB transaction data with user creation dates
- Handles CSV encoding issues
- Enriches transaction data with user information

### 4. `user_stats_calc.py`
**Purpose**: Calculates comprehensive user statistics and classifies users based on their transaction behavior.

**Inputs**:
- `backend/csv_results/tnx_joined_users_csvs/{merchant}_transactions_with_users.csv`

**Outputs**:
- Creates `backend/csv_results/user_stats_csvs/{merchant}_user_stats.csv`

**What it does**:
- Analyzes each user's transaction history before and after their account creation
- Classifies users as: 'new', 'existing', or 'reactivated'
- Computes average amounts, transaction counts, and frequency metrics
- Redistributes unallocated users if any (70% to new, 30% to existing)


### 5. `join_user_stats_to_cleaned_tnx.py`
**Purpose**: Combines cleaned transaction data with calculated user statistics.

**Inputs**:
- `backend/csv_results/user_stats_csvs/{merchant}_user_stats.csv`
- `backend/csv_results/cleaned_tnx_csvs/{merchant}_cleaned_transactions.csv`

**Outputs**:
- Creates `backend/csv_results/cleaned_user_stats_csvs/{merchant}_cleaned_user_stats.csv`

**What it does**:
- Joins transaction-level data with user-level statistics
- Enriches each transaction with user classification and behavior metrics
- Handles users without statistics by applying default classifications

### 6. `impact_stats.py`
**Purpose**: Generates comprehensive impact statistics at monthly, weekly, and overall levels.

**Inputs**:
- `backend/csv_results/cleaned_user_stats_csvs/{merchant}_cleaned_user_stats.csv`
- Merchant configuration for weekly caps

**Outputs**:
- `public/data/monthly_impact_stats/{merchant}_monthly_impact_stats_2025.csv`
- `public/data/weekly_impact_stats/{merchant}_weekly_impact_stats.csv`
- `public/data/overall_impact_stats/{merchant}_overall_impact_stats.csv`

**What it does**:
- Calculates monthly impact stats (2025 only)
- Generates weekly impact stats (all time)
- Computes overall impact statistics
- Applies weekly spending caps where configured
- Calculates frequency and value changes for existing/reactivated users
- Provides comprehensive metrics for dashboard visualization

### 7. `calculate_group_totals.py`
**Purpose**: Aggregates merchant-level statistics into group-level totals.

**Inputs**:
- `public/data/overall_impact_stats/{merchant}_overall_impact_stats.csv` files
- Group configuration from `merchant_config.py`

**Outputs**:
- `public/data/loan_remaining_csv/group_totals.csv`
- `public/data/loan_remaining_csv/group_totals_with_credits.csv`

**What it does**:
- Sums up total and capped spending across merchants within each group
- Tracks which merchants were processed successfully
- Includes loan credits from group configuration
- Creates group-level summary for loan management

## User Classification Logic & Assumptions

The classification system uses a user's account creation date as the reference point to analyze their transaction behavior:

1. **Time Windows**:
   - **Before**: Transactions occurring before the user's account creation date
   - **After**: Transactions occurring on or after the user's account creation date
   - **Historic**: Transactions from 365+ days before account creation
   - **Recent**: Transactions from 0-364 days before account creation

2. **Classification Rules**:
   - **New Users**: No transactions before account creation (`before_recent = 0` AND `before_historic = 0`) AND have transactions after account creation
   - **Existing Users**: Have recent transactions before account creation (`before_recent > 0`) AND have transactions after account creation
   - **Reactivated Users**: Have only historic transactions before account creation (`before_recent = 0` AND `before_historic > 0`) AND have transactions after account creation

3. **Key Assumptions**:
   - **Same-day transactions count as "after"**: Transactions on the account creation date are considered post-account behavior
   - **Users with no post-account transactions are ignored**: Since final stats only include users who appear in cleaned transactions (which require post-account transactions), users with `after_count = 0` are completely excluded from analysis
   - **Redistribution logic**: Unallocated users are distributed 70% to "new" and 30% to "existing" categories
   - **Frequency calculation**: Weekly frequency is calculated as `(transaction_count / days_in_period) * 7`
   - **Spend trend**: Determined by comparing average transaction amounts before vs after account creation


4. **Metrics Calculated**:
   - Average transaction amounts before/after account creation
   - Transaction counts in historic, recent, and post-account periods
   - Weekly transaction frequency before/after account creation
   - Total spend and spend trend (More/Same/Less)
   - First and last transaction dates in each period

## New User Allocation Flow (Unused as of Now)

The following scripts are currently commented out in `run_analytics.py` but represent an alternative approach to user classification that uses first DynamoDB transaction dates for more accurate user allocation, based on how many visits classify a user as "existing" per venue type.

### 8. `calculate_user_first_transaction.py`
**Purpose**: Calculates the first DynamoDB transaction date for each user across all their accounts.

**Inputs**:
- PostgreSQL database for user-account mapping
- `backend/csv_results/all_transactions.parquet` (from DynamoDB fetch)

**Outputs**:
- Creates `backend/csv_results/user_first_transactions.csv`
- Contains: userId, first_transaction_date, account_count, total_transactions, account_ids

**What it does**:
- Maps user IDs to account IDs from PostgreSQL
- Processes all DynamoDB transactions to find the earliest transaction date per user
- Handles users with multiple accounts by finding the earliest transaction across all accounts
- Provides comprehensive statistics about user transaction history
- Creates a lookup table for use by other scripts

### 9. `user_stats_calc_with_first_txn.py`
**Purpose**: Enhanced user statistics calculation using first DynamoDB transaction dates for more accurate user classification.

**Inputs**:
- `backend/csv_results/tnx_joined_users_csvs/{merchant}_transactions_with_users.csv`
- `backend/csv_results/user_first_transactions.csv`
- Merchant venue type and on-app date configuration
- User classification thresholds from `user_classification_config.py`

**Outputs**:
- Creates `backend/csv_results/user_stats_csvs/{merchant}_user_stats.csv` (enhanced version)

**What it does**:
- Uses first DynamoDB transaction dates instead of user creation dates for classification
- Uses the **later** of user creation date and merchant on-app date as the reference point for classification
- Implements prorated thresholds based on transaction history length
- Considers merchant on-app dates and venue types for classification
- Classifies users as 'new', 'existing', or 'reactivated' based on transaction frequency within historical windows

### 10. `join_user_stats_to_cleaned_tnx_with_first_txn.py`
**Purpose**: Joins cleaned transaction data with enhanced user statistics that include first DynamoDB transaction information.

**Inputs**:
- `backend/csv_results/user_stats_csvs/{merchant}_user_stats.csv` (from enhanced calculation)
- `backend/csv_results/cleaned_tnx_csvs/{merchant}_cleaned_transactions.csv`

**Outputs**:
- Creates `backend/csv_results/cleaned_user_stats_csvs/{merchant}_cleaned_user_stats.csv` (enhanced version)

**What it does**:
- Joins transaction data with enhanced user statistics
- Includes first DynamoDB transaction dates in the final dataset
- Enriches each transaction with user classification data

**Note**: This alternative flow provides more realistic user classification but is currently unused. The main pipeline uses simpler classification logic that redistributes unallocated users if any.


## Data Flow

```
PostgreSQL Database → cleaned_tnx.py → cleaned transactions
DynamoDB → dynamodb_to_csv_batched.py → DynamoDB transactions
cleaned transactions + DynamoDB transactions → join_tnx_with_users.py → enriched DynamoDB transactions with user IDs
enriched transactions → user_stats_calc.py → user statistics
user statistics + cleaned transactions → join_user_stats_to_cleaned_tnx.py → comprehensive data on every user
comprehensive data → impact_stats.py → impact statistics
impact statistics → calculate_group_totals.py → group summaries
```

## Configuration Files

- `db_config.py`: Database connection settings
- `merchant_config.py`: Merchant and group configurations, weekly caps, loan credits
- `user_classification_config.py`: User classification rules (unused as of now)

## Output Directory Structure

```
backend/csv_results/
├── cleaned_tnx_csvs/           # Cleaned PostgreSQL transactions
├── dynamodb_merchant_csvs/     # DynamoDB transactions by merchant
├── tnx_joined_users_csvs/      # Joined transaction and user data
├── user_stats_csvs/            # Calculated user statistics
└── cleaned_user_stats_csvs/    # Final enriched transaction data

public/data/
├── monthly_impact_stats/       # Monthly impact statistics (2025)
├── weekly_impact_stats/        # Weekly impact statistics (all time)
├── overall_impact_stats/      # Overall impact statistics
└── loan_remaining_csv/         # Group totals and loan credits
```

## Running the Pipeline
To run the pipeline from scratch:

1. **Delete previous pipeline outputs:**  
   Remove the following files if they exist:
   - `backend/csv_results/all_transactions.parquet`
   - `backend/csv_results/account_user_mapping.csv`

   You can do this from the command line with:
   ```bash
   rm -f backend/csv_results/all_transactions.parquet backend/csv_results/account_user_mapping.csv
   ```

2. **Login to AWS:**  
   Run the following command to authenticate before accessing DynamoDB:
   ```bash
   aws sso login --profile read-dynamo
   ```

3. **Run the analytics pipeline:**  
   Execute the pipeline script to process all analytics from scratch:
   ```bash
   python3 backend/run_analytics.py
   ```

4. **Calculate group-level impact for the frontend:**  
   After the Python analytics pipeline is done, create the aggregated `group_data.csv` file (used by the frontend dashboard) by running:
   ```bash
   node scripts/calculate-group-impact.js
   ```
   This will process the per-group totals and generate/update `public/data/loan_remaining_csv/group_data.csv`.

This will execute all non-commented scripts in sequence, processing data from both PostgreSQL and DynamoDB sources to generate analytics for the merchant dashboards.