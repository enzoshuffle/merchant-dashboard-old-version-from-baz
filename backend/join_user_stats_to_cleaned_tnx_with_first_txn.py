import csv
import os
from merchant_config import MERCHANT_CONFIG, get_csv_prefix

# Process each merchant
for merchant_name in MERCHANT_CONFIG.keys():
    csv_prefix = get_csv_prefix(merchant_name)
    
    # Load user stats for this merchant (with first transaction data)
    user_stats_file = f'backend/csv_results/user_stats_csvs/{csv_prefix}_user_stats.csv'
    cleaned_tnx_file = f'backend/csv_results/cleaned_tnx_csvs/{csv_prefix}_cleaned_transactions.csv'
    
    if not os.path.exists(user_stats_file):
        print(f"Skipping {merchant_name}: {user_stats_file} not found")
        continue
        
    if not os.path.exists(cleaned_tnx_file):
        print(f"Skipping {merchant_name}: {cleaned_tnx_file} not found")
        continue
    
    # Load user stats into a dictionary
    user_stats = {}
    with open(user_stats_file, newline='') as userfile:
        reader = csv.DictReader(userfile)
        for row in reader:
            user_id = row.get('user_id')
            if user_id:
                user_stats[user_id] = {
                    'avg_amount_before': row.get('avg_amount_before', ''),
                    'avg_amount_after': row.get('avg_amount_after', ''),
                    'transactions_before_historic': row.get('transactions_before_historic', ''),
                    'transactions_before_recent': row.get('transactions_before_recent', ''),
                    'transactions_before': row.get('transactions_before', ''),
                    'transactions_after': row.get('transactions_after', ''),
                    'avg_freq_before_per_week': row.get('avg_freq_before_per_week', ''),
                    'avg_freq_after_per_week': row.get('avg_freq_after_per_week', ''),
                    'user_type': row.get('user_type', ''),
                    'total_spend': row.get('total_spend', ''),
                    'spend_trend': row.get('spend_trend', ''),
                    'first_dynamodb_transaction': row.get('first_dynamodb_transaction', '')
                }
    
    # Join cleaned transactions with user stats
    joined_rows = []
    with open(cleaned_tnx_file, newline='') as tnxfile:
        reader = csv.DictReader(tnxfile)
        # Preserve all original fields from cleaned transactions, including transaction_week
        fieldnames = reader.fieldnames + [
            'avg_amount_before', 'avg_amount_after', 'transactions_before_historic',
            'transactions_before_recent', 'transactions_before', 'transactions_after',
            'avg_freq_before_per_week', 'avg_freq_after_per_week',
            'user_type', 'total_spend', 'spend_trend', 'first_dynamodb_transaction'
        ]
        
        for row in reader:
            user_id = row.get('userId')
            user_info = user_stats.get(user_id, {})
            
            # Add user stats to the row
            row['avg_amount_before'] = user_info.get('avg_amount_before', '')
            row['avg_amount_after'] = user_info.get('avg_amount_after', '')
            row['transactions_before_historic'] = user_info.get('transactions_before_historic', '')
            row['transactions_before_recent'] = user_info.get('transactions_before_recent', '')
            row['transactions_before'] = user_info.get('transactions_before', '')
            row['transactions_after'] = user_info.get('transactions_after', '')
            row['avg_freq_before_per_week'] = user_info.get('avg_freq_before_per_week', '')
            row['avg_freq_after_per_week'] = user_info.get('avg_freq_after_per_week', '')
            row['user_type'] = user_info.get('user_type', '')
            row['total_spend'] = user_info.get('total_spend', '')
            row['spend_trend'] = user_info.get('spend_trend', '')
            row['first_dynamodb_transaction'] = user_info.get('first_dynamodb_transaction', '')
            
            joined_rows.append(row)
    
    # Save joined data
    output_dir = "backend/csv_results/cleaned_user_stats_csvs"
    os.makedirs(output_dir, exist_ok=True)
    output_file = f'{output_dir}/{csv_prefix}_cleaned_user_stats.csv'
    
    with open(output_file, 'w', newline='') as outfile:
        writer = csv.DictWriter(outfile, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(joined_rows)
    
    print(f'Wrote {output_file} with {len(joined_rows)} rows for {merchant_name} (including first DynamoDB transaction dates).')
