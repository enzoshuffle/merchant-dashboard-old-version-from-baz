# Test impact stats for Diecast merchant using cleaned_user_stats_csvs
# This is a simplified version of impact_stats.py for quick testing

import csv
from datetime import datetime
from collections import defaultdict
import os

# Test for Diecast merchant
merchant_name = 'Climat'
csv_prefix = 'climat'

# Load cleaned transactions with user stats
cleaned_user_stats_file = f'backend/csv_results/cleaned_user_stats_csvs/{csv_prefix}_cleaned_user_stats.csv'

if not os.path.exists(cleaned_user_stats_file):
    print(f"Error: {cleaned_user_stats_file} not found")
    exit(1)

print(f"Processing {merchant_name} from {cleaned_user_stats_file}")

# Monthly stats (only for 2025)
monthly_stats = defaultdict(lambda: {
    'total_users': set(),
    'new_users': set(),
    'existing_users': set(),
    'reactivated_users': set(),
    'new_spend': 0,
    'existing_spend': 0,
    'reactivated_spend': 0,
    'total_spend': 0
})

# Overall stats
overall_stats = {
    'total_users': set(),
    'new_users': set(),
    'existing_users': set(),
    'reactivated_users': set(),
    'new_spend': 0,
    'existing_spend': 0,
    'reactivated_spend': 0,
    'total_spend': 0,
    'avg_amount_before_values': [],
    'avg_amount_after_values': []
}

# Process transactions
transaction_count = 0
with open(cleaned_user_stats_file, newline='') as infile:
    reader = csv.DictReader(infile)
    for row in reader:
        user_id = row.get('userId')
        amount = abs(float(row.get('amount', 0)))
        user_type = row.get('user_type')
        transaction_month = row.get('transaction_month')
        avg_amount_before = row.get('avg_amount_before')
        avg_amount_after = row.get('avg_amount_after')
        
        if not user_id or not user_type or not transaction_month:
            continue
        
        transaction_count += 1
        
        # Parse transaction month for grouping
        try:
            dt = datetime.strptime(transaction_month.split(' ')[0], '%Y-%m-%d')
            # Only process 2025 transactions for monthly stats
            if dt.year == 2025:
                month_key = (dt.year, dt.month)
            else:
                month_key = None
        except:
            continue
        
        # Add to monthly stats (only for 2025)
        if month_key:
            monthly_stats[month_key]['total_users'].add(user_id)
            monthly_stats[month_key]['total_spend'] += amount
            if user_type == 'new':
                monthly_stats[month_key]['new_users'].add(user_id)
                monthly_stats[month_key]['new_spend'] += amount
            elif user_type == 'existing':
                monthly_stats[month_key]['existing_users'].add(user_id)
                monthly_stats[month_key]['existing_spend'] += amount
            elif user_type == 'reactivated':
                monthly_stats[month_key]['reactivated_users'].add(user_id)
                monthly_stats[month_key]['reactivated_spend'] += amount
            
        # Add to overall stats (all years)
        overall_stats['total_users'].add(user_id)
        overall_stats['total_spend'] += amount
        
        # Collect avg_amount values for averaging (only add once per user)
        if user_id not in overall_stats.get('_processed_users', set()):
            if avg_amount_before and avg_amount_before.strip():
                try:
                    avg_before_val = abs(float(avg_amount_before))
                    if avg_before_val > 0:
                        overall_stats['avg_amount_before_values'].append(avg_before_val)
                except:
                    pass
            if avg_amount_after and avg_amount_after.strip():
                try:
                    avg_after_val = abs(float(avg_amount_after))
                    if avg_after_val > 0:
                        overall_stats['avg_amount_after_values'].append(avg_after_val)
                except:
                    pass
            overall_stats.setdefault('_processed_users', set()).add(user_id)
        
        if user_type == 'new':
            overall_stats['new_users'].add(user_id)
            overall_stats['new_spend'] += amount
        elif user_type == 'existing':
            overall_stats['existing_users'].add(user_id)
            overall_stats['existing_spend'] += amount
        elif user_type == 'reactivated':
            overall_stats['reactivated_users'].add(user_id)
            overall_stats['reactivated_spend'] += amount

print(f"Processed {transaction_count} transactions")
print(f"Total unique users: {len(overall_stats['total_users'])}")

# Write monthly stats (only 2025)
monthly_output_dir = "frontend/public/data/test_csvs"
os.makedirs(monthly_output_dir, exist_ok=True)
monthly_output = f'{monthly_output_dir}/{csv_prefix}_monthly_impact_stats_2025.csv'
with open(monthly_output, 'w', newline='') as outfile:
    fieldnames = [
        'MonthYear', 'NumberNew', 'NumberReactive', 'NumberExisting',
        'ValueNew', 'ValueReactive', 'ValueExisting', 'TotalUsers', 'TotalValue'
    ]
    writer = csv.DictWriter(outfile, fieldnames=fieldnames)
    writer.writeheader()
    
    for (year, month) in sorted(monthly_stats.keys()):
        stats = monthly_stats[(year, month)]
        month_year = datetime(year, month, 1).strftime('%B %Y')
        
        writer.writerow({
            'MonthYear': month_year,
            'NumberNew': len(stats['new_users']),
            'NumberReactive': len(stats['reactivated_users']),
            'NumberExisting': len(stats['existing_users']),
            'ValueNew': round(stats['new_spend'], 2),
            'ValueReactive': round(stats['reactivated_spend'], 2),
            'ValueExisting': round(stats['existing_spend'], 2),
            'TotalUsers': len(stats['total_users']),
            'TotalValue': round(stats['total_spend'], 2)
        })

# Write overall stats
overall_output_dir = "frontend/public/data/test_csvs"
os.makedirs(overall_output_dir, exist_ok=True)
overall_output = f'{overall_output_dir}/{csv_prefix}_overall_impact_stats.csv'
with open(overall_output, 'w', newline='') as outfile:
    fieldnames = [
        'total_users', 'new_users_count', 'existing_users_count', 'reactivated_users_count',
        'new_spend', 'existing_spend', 'reactivated_spend', 'total_spend',
        'avg_amount_before', 'avg_amount_after'
    ]
    writer = csv.DictWriter(outfile, fieldnames=fieldnames)
    writer.writeheader()
    
    # Calculate averages
    avg_amount_before = 0
    if overall_stats['avg_amount_before_values']:
        avg_amount_before = sum(overall_stats['avg_amount_before_values']) / len(overall_stats['avg_amount_before_values'])
    
    avg_amount_after = 0
    if overall_stats['avg_amount_after_values']:
        avg_amount_after = sum(overall_stats['avg_amount_after_values']) / len(overall_stats['avg_amount_after_values'])
    
    writer.writerow({
        'total_users': len(overall_stats['total_users']),
        'new_users_count': len(overall_stats['new_users']),
        'existing_users_count': len(overall_stats['existing_users']),
        'reactivated_users_count': len(overall_stats['reactivated_users']),
        'new_spend': round(overall_stats['new_spend'], 2),
        'existing_spend': round(overall_stats['existing_spend'], 2),
        'reactivated_spend': round(overall_stats['reactivated_spend'], 2),
        'total_spend': round(overall_stats['total_spend'], 2),
        'avg_amount_before': round(avg_amount_before, 2),
        'avg_amount_after': round(avg_amount_after, 2)
    })

print(f'Wrote {monthly_output} and {overall_output} with impact statistics for {merchant_name}.')
print(f"Monthly stats for 2025: {len(monthly_stats)} months")
print(f"Overall stats - Total users: {len(overall_stats['total_users'])}, Total spend: £{round(overall_stats['total_spend'], 2)}") 