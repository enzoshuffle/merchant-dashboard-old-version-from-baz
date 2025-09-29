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
                u.id AS user_id,
                u."createdAt" AS user_created_at
            FROM "User" u
            )
            SELECT 
            oba."id" AS accountId,
            oba."userId" AS userId,
            ud.user_created_at,
            t."bookingDateTime" AS transaction_date,
            t."createdAt"       AS transaction_created_at,
            DATE_TRUNC('month', (t."bookingDateTime" AT TIME ZONE 'Europe/London'))::date AS transaction_month,
            DATE_TRUNC('week', (t."bookingDateTime" AT TIME ZONE 'Europe/London'))::date AS transaction_week,
            CAST(REPLACE(t."amount", '£', '') AS numeric) AS amount
            FROM "ObcTransactions" t
            JOIN "ObcBankAccount" oba ON oba.id = t."accountId"
            JOIN user_data ud         ON ud.user_id = oba."userId"
            WHERE t."merchantId" = %s
        '''
        cur.execute(query, (merchant_id,))
        for accountId, userId, user_created_at, transaction_date, transaction_created_at, transaction_month, transaction_week, amount in cur.fetchall():
            transactions.append({
                'accountId': accountId,
                'userId': userId,
                'user_created_at': user_created_at,
                'createdAt': transaction_created_at,
                'transaction_date': transaction_date,
                'transaction_month': transaction_month,
                'transaction_week': transaction_week,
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
        fieldnames = ['accountId', 'userId', 'user_created_at', 'createdAt', 'transaction_date', 'transaction_month', 'transaction_week', 'amount']
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()
        for row in transactions:
            writer.writerow(row)
    print(f"Saved {len(transactions)} transactions for {merchant_name} to {output_csv}")
