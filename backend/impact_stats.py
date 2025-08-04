# from @backend/csv_results/cleaned_user_stats_csvs, calculate the impact stats first on a month of year basis and then overall stats.
# for each month of year, calculate the following:
# - the number of users who were new in that month
# - the number of users who were existing in that month
# - the number of users who were reactivated in that month
# - the total spend for new users in that month
# - the total spend for existing users in that month
# - the total spend for reactivated users in that month
# - the total spend for all users in that month
# save as csv

# then calculate the overall stats:
# - the total number of users
# - the number of users who were new
# - the number of users who were existing
# - the number of users who were reactivated
# - the total spend for new users
# - the total spend for existing users
# - the total spend for reactivated users
# - the total spend for all users
# save as csv

import csv
from datetime import datetime
from collections import defaultdict
from merchant_config import MERCHANT_CONFIG, get_csv_prefix
import os

# Process each merchant
for merchant_name in MERCHANT_CONFIG.keys():
    csv_prefix = get_csv_prefix(merchant_name)
    
    # Load cleaned transactions with user stats
    cleaned_user_stats_file = f'backend/csv_results/cleaned_user_stats_csvs/{csv_prefix}_cleaned_user_stats.csv'
    
    if not os.path.exists(cleaned_user_stats_file):
        print(f"Skipping {merchant_name}: {cleaned_user_stats_file} not found")
        continue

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

    # Write monthly stats (only 2025)
    monthly_output_dir = "frontend/public/data/monthly_impact_stats"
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
    overall_output_dir = "frontend/public/data/overall_impact_stats"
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