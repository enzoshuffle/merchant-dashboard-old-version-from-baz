#!/usr/bin/env python3
"""
Script to analyze user transaction data and create a flat file showing:
- userID
- merchant 
- number of transactions

This script processes all CSV files in the tnx_joined_users_csvs.zip archive.
"""

import zipfile
import pandas as pd
import csv
from collections import defaultdict
import os
import sys

def extract_merchant_name(filename):
    """Extract merchant name from filename like 'maray_manchester_transactions_with_users.csv'"""
    # Remove the suffix and prefix
    name = filename.replace('_transactions_with_users.csv', '')
    return name

def process_transaction_csv(csv_content, merchant_name):
    """Process a single CSV file and return user transaction counts"""
    user_transactions = defaultdict(int)
    
    # Use StringIO to read CSV content
    from io import StringIO
    df = pd.read_csv(StringIO(csv_content))
    
    # Look for user ID column (common names: userId, user_id, ID, Account ID)
    user_id_col = None
    for col in df.columns:
        if col.lower() in ['userid', 'user_id', 'id', 'account id', 'accountid']:
            user_id_col = col
            break
    
    if user_id_col is None:
        print(f"Warning: Could not find user ID column in {merchant_name}")
        print(f"Available columns: {list(df.columns)}")
        return {}
    
    # Count transactions per user
    for user_id in df[user_id_col]:
        if pd.notna(user_id):  # Skip NaN values
            user_transactions[str(user_id)] += 1
    
    return user_transactions

def main():
    zip_path = "public/data/tnx_joined_users_csvs.zip"
    
    if not os.path.exists(zip_path):
        print(f"Error: {zip_path} not found")
        sys.exit(1)
    
    # Dictionary to store all user-merchant transaction counts
    all_transactions = defaultdict(lambda: defaultdict(int))
    
    print("Processing transaction CSV files...")
    
    with zipfile.ZipFile(zip_path, 'r') as zip_file:
        # Get list of CSV files
        csv_files = [f for f in zip_file.namelist() if f.endswith('_transactions_with_users.csv')]
        
        print(f"Found {len(csv_files)} transaction CSV files")
        
        for csv_file in csv_files:
            merchant_name = extract_merchant_name(os.path.basename(csv_file))
            print(f"Processing {merchant_name}...")
            
            try:
                # Read CSV content from zip
                with zip_file.open(csv_file) as f:
                    csv_content = f.read().decode('utf-8')
                
                # Process the CSV
                user_counts = process_transaction_csv(csv_content, merchant_name)
                
                # Store results
                for user_id, count in user_counts.items():
                    all_transactions[user_id][merchant_name] = count
                    
            except Exception as e:
                print(f"Error processing {merchant_name}: {e}")
                continue
    
    # Create flat file output
    output_file = "user_merchant_transactions.csv"
    print(f"\nWriting results to {output_file}...")
    
    with open(output_file, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['userID', 'merchant', 'transaction_count'])
        
        for user_id, merchant_counts in all_transactions.items():
            for merchant, count in merchant_counts.items():
                writer.writerow([user_id, merchant, count])
    
    # Print summary statistics
    total_users = len(all_transactions)
    total_merchants = len(set(merchant for user_data in all_transactions.values() for merchant in user_data.keys()))
    total_transactions = sum(count for user_data in all_transactions.values() for count in user_data.values())
    
    print(f"\nSummary:")
    print(f"Total unique users: {total_users:,}")
    print(f"Total merchants: {total_merchants}")
    print(f"Total transactions: {total_transactions:,}")
    print(f"Output written to: {output_file}")
    
    # Show sample of results
    print(f"\nSample of results:")
    sample_count = 0
    for user_id, merchant_counts in list(all_transactions.items())[:5]:
        for merchant, count in list(merchant_counts.items())[:3]:
            print(f"  {user_id} -> {merchant}: {count} transactions")
            sample_count += 1
            if sample_count >= 10:
                break
        if sample_count >= 10:
            break

if __name__ == "__main__":
    main()
