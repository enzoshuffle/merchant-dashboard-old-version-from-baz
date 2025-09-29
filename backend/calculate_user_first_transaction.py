#!/usr/bin/env python3
"""
Script to calculate the first DynamoDB transaction date for each user across all their accounts.
This script reads all DynamoDB transactions, groups them by userId, and finds the earliest
transaction date for each user. The results are saved for use in other parts of the pipeline.
"""

import pandas as pd
import csv
import os
import psycopg2
from datetime import datetime
from collections import defaultdict
from merchant_config import MERCHANT_CONFIG, get_csv_prefix
from db_config import DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD

def parse_date(s):
    """Parse various date formats"""
    if not s:
        return None
    for fmt in ("%Y-%m-%dT%H:%M:%S.%fZ", "%Y-%m-%dT%H:%M:%S.%f", "%Y-%m-%dT%H:%M:%SZ", 
                "%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None

def get_user_account_mapping():
    """
    Get user_id to account_id mapping from PostgreSQL database.
    """
    print("Fetching user-account mapping from PostgreSQL...")
    
    try:
        conn = psycopg2.connect(
            host=DB_HOST,
            port=DB_PORT,
            dbname=DB_NAME,
            user=DB_USER,
            password=DB_PASSWORD
        )
        cur = conn.cursor()
        
        query = '''
        SELECT
          ba."userId"  AS user_id,
          ba.id        AS account_id
        FROM "ObcBankAccount" ba
        ORDER BY ba."userId", ba.id;
        '''
        
        cur.execute(query)
        results = cur.fetchall()
        
        # Build mapping: user_id -> list of account_ids
        user_account_mapping = defaultdict(list)
        for user_id, account_id in results:
            user_account_mapping[user_id].append(account_id)
        
        cur.close()
        conn.close()
        
        print(f"Found {len(user_account_mapping):,} users with {sum(len(accounts) for accounts in user_account_mapping.values()):,} total accounts")
        return dict(user_account_mapping)
        
    except Exception as e:
        print(f"Error connecting to database: {e}")
        return {}

def calculate_user_first_transactions():
    """
    Calculate the first DynamoDB transaction date for each user across all their accounts.
    """
    print("=== Calculating User First Transaction Dates ===")
    
    # Get user-account mapping from PostgreSQL
    user_account_mapping = get_user_account_mapping()
    if not user_account_mapping:
        print("No user-account mapping found. Exiting.")
        return
    
    # Read all DynamoDB transactions
    parquet_path = "backend/csv_results/all_transactions.parquet"
    
    if not os.path.exists(parquet_path):
        print(f"Error: Parquet file not found at {parquet_path}")
        print("Please run the DynamoDB fetch first.")
        return
    
    print(f"Loading transactions from {parquet_path}...")
    transactions_df = pd.read_parquet(parquet_path)
    print(f"Loaded {len(transactions_df):,} transactions")
    
    # Group by userId and find first transaction date
    user_first_transactions = {}
    
    print("Processing transactions to find first transaction date per user...")
    
    # Create account_id to user_id mapping for quick lookup
    account_to_user = {}
    for user_id, account_ids in user_account_mapping.items():
        for account_id in account_ids:
            account_to_user[account_id] = user_id
    
    print(f"Created account-to-user mapping for {len(account_to_user):,} accounts")
    
    for _, row in transactions_df.iterrows():
        account_id = row.get('accountId')
        transaction_date_str = row.get('createdAt') or row.get('bookingDateTime')
        
        if not account_id or not transaction_date_str:
            continue
        
        # Get user_id from account_id
        user_id = account_to_user.get(account_id)
        if not user_id:
            continue  # Skip transactions for accounts not in our mapping
            
        # Parse transaction date
        transaction_date = parse_date(transaction_date_str)
        if transaction_date is None:
            continue
        
        # Track first transaction for this user
        if user_id not in user_first_transactions:
            user_first_transactions[user_id] = {
                'first_transaction_date': transaction_date,
                'first_transaction_date_str': transaction_date_str,
                'account_ids': set(),
                'total_transactions': 0
            }
        
        # Update if this is an earlier transaction
        if transaction_date < user_first_transactions[user_id]['first_transaction_date']:
            user_first_transactions[user_id]['first_transaction_date'] = transaction_date
            user_first_transactions[user_id]['first_transaction_date_str'] = transaction_date_str
        
        # Track account IDs and transaction count
        user_first_transactions[user_id]['account_ids'].add(account_id)
        user_first_transactions[user_id]['total_transactions'] += 1
    
    print(f"Found first transaction dates for {len(user_first_transactions):,} users")
    
    # Convert to list for CSV output
    user_first_data = []
    for user_id, data in user_first_transactions.items():
        user_first_data.append({
            'userId': user_id,
            'first_transaction_date': data['first_transaction_date_str'],
            'first_transaction_date_parsed': data['first_transaction_date'].isoformat(),
            'account_count': len(data['account_ids']),
            'total_transactions': data['total_transactions'],
            'account_ids': '|'.join(sorted(data['account_ids']))
        })
    
    # Sort by first transaction date
    user_first_data.sort(key=lambda x: x['first_transaction_date_parsed'])
    
    # Save to CSV
    output_dir = "backend/csv_results"
    os.makedirs(output_dir, exist_ok=True)
    output_file = f"{output_dir}/user_first_transactions.csv"
    
    with open(output_file, 'w', newline='') as outfile:
        fieldnames = ['userId', 'first_transaction_date', 'first_transaction_date_parsed', 
                     'account_count', 'total_transactions', 'account_ids']
        writer = csv.DictWriter(outfile, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(user_first_data)
    
    print(f"Saved user first transaction data to {output_file}")
    
    # Print summary statistics
    print("\n=== Summary Statistics ===")
    print(f"Total users: {len(user_first_data):,}")
    
    if user_first_data:
        earliest_date = min(data['first_transaction_date_parsed'] for data in user_first_data)
        latest_date = max(data['first_transaction_date_parsed'] for data in user_first_data)
        print(f"Earliest first transaction: {earliest_date}")
        print(f"Latest first transaction: {latest_date}")
        
        # Account distribution
        account_counts = [data['account_count'] for data in user_first_data]
        single_account_users = sum(1 for count in account_counts if count == 1)
        multi_account_users = len(account_counts) - single_account_users
        
        print(f"Users with single account: {single_account_users:,}")
        print(f"Users with multiple accounts: {multi_account_users:,}")
        
        if multi_account_users > 0:
            max_accounts = max(account_counts)
            print(f"Maximum accounts per user: {max_accounts}")
    
    return user_first_data

def create_user_first_transaction_lookup():
    """
    Create a lookup dictionary for quick access to user first transaction dates.
    This can be used by other scripts.
    """
    lookup_file = "backend/csv_results/user_first_transactions.csv"
    
    if not os.path.exists(lookup_file):
        print(f"Lookup file not found: {lookup_file}")
        return {}
    
    user_first_lookup = {}
    
    with open(lookup_file, 'r', newline='') as infile:
        reader = csv.DictReader(infile)
        for row in reader:
            user_id = row.get('userId')
            first_date = row.get('first_transaction_date')
            if user_id and first_date:
                user_first_lookup[user_id] = first_date
    
    print(f"Created lookup for {len(user_first_lookup):,} users")
    return user_first_lookup

if __name__ == "__main__":
    calculate_user_first_transactions()
