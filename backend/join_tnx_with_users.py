import csv
import psycopg2
from datetime import datetime, date
from collections import defaultdict
from merchant_config import MERCHANT_CONFIG, get_csv_prefix
from db_config import DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
import os
    # First, clean the CSV file by removing BOM and standardizing headers
import tempfile
import shutil

# Step 1: Load or create account-user mapping CSV
account_user_mapping_file = "backend/csv_results/account_user_mapping.csv"
account_to_user = {}

if os.path.exists(account_user_mapping_file):
    print(f"Loading account-user mapping from {account_user_mapping_file}")
    

    
    # Read the original file and clean it
    with open(account_user_mapping_file, 'r', encoding='utf-8-sig') as infile:
        content = infile.read()
    
    # Create a temporary file with cleaned content
    with tempfile.NamedTemporaryFile(mode='w', delete=False, encoding='utf-8') as temp_file:
        temp_file.write(content)
        temp_filename = temp_file.name
    
    # Replace the original file with the cleaned version
    shutil.move(temp_filename, account_user_mapping_file)
    
    # Now read the cleaned file
    with open(account_user_mapping_file, 'r') as f:
        reader = csv.DictReader(f)
        print(f"CSV columns: {reader.fieldnames}")
        
        # Standardize column names
        expected_columns = ['account_id', 'user_id', 'user_created_at']
        column_mapping = {}
        
        for field in reader.fieldnames:
            # Remove BOM and normalize
            clean_field = field.replace('\ufeff', '').strip()
            if clean_field.lower() in ['account id', 'accountid', 'account_id']:
                column_mapping[field] = 'account_id'
            elif clean_field.lower() in ['user id', 'userid', 'user_id']:
                column_mapping[field] = 'user_id'
            elif clean_field.lower() in ['user created at', 'usercreatedat', 'user_created_at']:
                column_mapping[field] = 'user_created_at'
        
        print(f"Column mapping: {column_mapping}")
        
        count = 0
        for row in reader:
            # Use the mapping to get the correct values
            account_id = None
            user_id = None
            user_created_at = None
            
            for original_field, standard_field in column_mapping.items():
                if standard_field == 'account_id':
                    account_id = row.get(original_field)
                elif standard_field == 'user_id':
                    user_id = row.get(original_field)
                elif standard_field == 'user_created_at':
                    user_created_at = row.get(original_field)
            
            if account_id and user_id:
                account_to_user[account_id] = (user_id, user_created_at)
                count += 1
            if count < 3:  # Debug first few rows
                print(f"Row {count}: account_id='{account_id}', user_id='{user_id}', user_created_at='{user_created_at}'")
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
