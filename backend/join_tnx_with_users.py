import csv
import psycopg2
from datetime import datetime, date
from collections import defaultdict
from merchant_config import MERCHANT_CONFIG, get_csv_prefix
from db_config import DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
import os

# Step 1: Load or create account-user mapping CSV
account_user_mapping_file = "backend/csv_results/account_user_mapping.csv"
account_to_user = {}

if os.path.exists(account_user_mapping_file):
    print(f"Loading account-user mapping from {account_user_mapping_file}")
    with open(account_user_mapping_file, 'r') as f:
        reader = csv.DictReader(f)
        for row in reader:
            account_id = row.get('account_id')
            user_id = row.get('user_id')
            user_created_at = row.get('user_created_at')
            if account_id and user_id:
                account_to_user[account_id] = (user_id, user_created_at)
    print(f"Loaded {len(account_to_user):,} account-user mappings from CSV")
else:
    print("Account-user mapping CSV not found. Creating from PostgreSQL...")
    try:
        conn = psycopg2.connect(
            host=DB_HOST,
            port=DB_PORT,
            dbname=DB_NAME,
            user=DB_USER,
            password=DB_PASSWORD
        )
        cur = conn.cursor()
        
        # Query to get account_id, user_id, and user_created_at
        query = '''
        SELECT
            ba.id AS account_id,
            ba."userId" AS user_id,
            u."createdAt" AS user_created_at
        FROM "ObcBankAccount" ba
        JOIN "User" u ON ba."userId" = u.id
        WHERE ba."userId" IS NOT NULL
        ORDER BY ba."userId", ba.id;
        '''
        
        cur.execute(query)
        results = cur.fetchall()
        
        # Save to CSV
        os.makedirs("backend/csv_results", exist_ok=True)
        with open(account_user_mapping_file, 'w', newline='') as outfile:
            writer = csv.writer(outfile)
            writer.writerow(['account_id', 'user_id', 'user_created_at'])
            writer.writerows(results)
        
        # Load into memory
        for account_id, user_id, user_created_at in results:
            if account_id and user_id:
                account_to_user[account_id] = (user_id, user_created_at)
        
        print(f"Created and loaded {len(account_to_user):,} account-user mappings from PostgreSQL")
        
        cur.close()
        conn.close()
        
    except Exception as e:
        print(f"Error fetching account-user mapping from PostgreSQL: {e}")
        exit(1)

# Process each merchant
for merchant_name in MERCHANT_CONFIG.keys():
    csv_prefix = get_csv_prefix(merchant_name)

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

    print(f'Wrote {output_file} with userId and user_created_at joined from PostgreSQL.')
