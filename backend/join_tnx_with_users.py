import csv
from datetime import datetime, date
from collections import defaultdict
from merchant_config import MERCHANT_CONFIG, get_csv_prefix
import os

# Process each merchant
for merchant_name in MERCHANT_CONFIG.keys():
    csv_prefix = get_csv_prefix(merchant_name)
    
    # Step 1: Build accountId -> (userId, user_created_at) mapping from cleaned_transactions.csv
    account_to_user = {}
    cleaned_transactions_file = f'backend/csv_results/cleaned_tnx_csvs/{csv_prefix}_cleaned_transactions.csv'
    
    if not os.path.exists(cleaned_transactions_file):
        print(f"Skipping {merchant_name}: {cleaned_transactions_file} not found")
        continue
        
    with open(cleaned_transactions_file, newline='') as userfile:
        reader = csv.DictReader(userfile)
        for row in reader:
            account_id = row.get('accountId')
            user_id = row.get('userId')
            user_created_at = row.get('user_created_at') or row.get('userCreatedAt')
            if account_id and user_id:
                account_to_user[account_id] = (user_id, user_created_at)

    # Step 2: Read transactions and join with user info
    joined_rows = []
    dynamodb_file = f'backend/csv_results/dynamodb_merchant_csvs/{csv_prefix}_dynamodb_results.csv'
    
    if not os.path.exists(dynamodb_file):
        print(f"Skipping {merchant_name}: {dynamodb_file} not found")
        continue
        
    with open(dynamodb_file, newline='') as infile:
        reader = csv.DictReader(infile)
        fieldnames = reader.fieldnames + ['userId', 'user_created_at']
        for row in reader:
            account_id = row.get('accountId')
            user_info = account_to_user.get(account_id)
            if user_info:
                row['userId'] = user_info[0]
                row['user_created_at'] = user_info[1]
            else:
                row['userId'] = ''
                row['user_created_at'] = ''
            joined_rows.append(row)

    # Step 3: Write output
    output_dir = "backend/csv_results/tnx_joined_users_csvs"
    os.makedirs(output_dir, exist_ok=True)
    output_file = f'{output_dir}/{csv_prefix}_transactions_with_users.csv'
    with open(output_file, 'w', newline='') as outfile:
        writer = csv.DictWriter(outfile, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(joined_rows)

    print(f'Wrote {output_file} with userId and user_created_at joined from {cleaned_transactions_file}.')
