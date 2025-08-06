# find duplicate userIds in @backend/csv_results/transactions_with_users.csv and count and print them also save as csv

import csv
import os

with open('backend/csv_results/transactions_with_users.csv', newline='') as infile:
    reader = csv.DictReader(infile)
    user_ids = set()
    dup_count = 0
    dup_user_ids = []
    for row in reader:
        user_id = row.get('userId')
        if user_id in user_ids:
            dup_count += 1
            dup_user_ids.append(user_id)
        user_ids.add(user_id)
    print(f"Found {dup_count} duplicate userIds")
    os.makedirs('backend/csv_results', exist_ok=True)
    with open('backend/csv_results/dup_user_ids.csv', 'w', newline='') as outfile:
        writer = csv.writer(outfile)
        writer.writerow(['userId'])
        for user_id in dup_user_ids:
            writer.writerow([user_id])