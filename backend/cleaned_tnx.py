import csv
import psycopg2
from datetime import datetime
from collections import defaultdict
from db_config import DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
from merchant_config import MERCHANT_CONFIG, get_merchant_id, get_csv_prefix
import os

# Process each merchant
for merchant_name, merchant_data in MERCHANT_CONFIG.items():
    merchant_id = get_merchant_id(merchant_name)
    csv_prefix = get_csv_prefix(merchant_name)
    
    # Step 1: Query all transactions for the merchant
    transactions = []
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
            WITH user_data AS (
                SELECT 
                    "User".id AS user_id,
                    "User".email,
                    "UserProfile".name,
                    "User"."createdAt" AS user_created_at
                FROM 
                    "User"
                JOIN 
                    "UserProfile" ON "User"."profileId" = "UserProfile".id
            )
            SELECT 
                "ObcBankAccount"."id" AS accountId,
                "ObcBankAccount"."userId",
                ud.user_created_at AS user_created_at,
                "ObcTransactions"."bookingDateTime" AS transaction_date,
                DATE_TRUNC('month', "ObcTransactions"."bookingDateTime") AS transaction_month,
                CAST(REPLACE("ObcTransactions"."amount", '£', '') AS numeric) AS transaction_amount
                
            FROM 
                "ObcTransactions"
            JOIN 
                "ObcBankAccount" ON "ObcTransactions"."accountId" = "ObcBankAccount".id
            JOIN 
                user_data ud ON ud.user_id = "ObcBankAccount"."userId"
            WHERE 
                "ObcTransactions"."merchantId" = %s
        '''
        cur.execute(query, (merchant_id,))
        for accountId, userId, user_created_at, bookingDateTime, transaction_month, amount in cur.fetchall():
            transactions.append({
                'accountId': accountId,
                'userId': userId,
                'user_created_at': user_created_at,
                'bookingDateTime': bookingDateTime,
                'transaction_month': transaction_month,
                'amount': abs(float(amount)) if amount is not None else 0
            })
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Database error for {merchant_name}:", e)
        continue

    # Save the transactions data to a CSV file
    output_dir = "backend/csv_results/cleaned_tnx_csvs"
    os.makedirs(output_dir, exist_ok=True)
    output_csv = f"{output_dir}/{csv_prefix}_cleaned_transactions.csv"
    with open(output_csv, mode="w", newline="") as csvfile:
        fieldnames = ['accountId', 'userId', 'user_created_at', 'bookingDateTime', 'transaction_month', 'amount']
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()
        for row in transactions:
            writer.writerow(row)
    print(f"Saved {len(transactions)} transactions for {merchant_name} to {output_csv}")
