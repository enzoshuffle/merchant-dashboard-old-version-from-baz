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
# - frequency and value change calculations (ONLY for existing and reactivated users)
# save as csv

import csv
from datetime import datetime, date
from collections import defaultdict
from statistics import median
from merchant_config import MERCHANT_CONFIG, get_csv_prefix, get_merchant_weekly_cap, is_merchant_capped_for_week
import os

def parse_date(s):
    if not s:
        return None
    for fmt in ("%Y-%m-%dT%H:%M:%S.%fZ", "%Y-%m-%dT%H:%M:%S.%f", "%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None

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

    # Weekly stats (all time)
    weekly_stats = defaultdict(lambda: {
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
        'avg_amount_after_values': [],
        'median_amount_before_values': [],
        'median_amount_after_values': [],
        'avg_freq_before_values': [],
        'avg_freq_after_values': [],
        'median_freq_before_values': [],
        'median_freq_after_values': []
    }

    # Process transactions
    with open(cleaned_user_stats_file, newline='') as infile:
        reader = csv.DictReader(infile)
        for row in reader:
            user_id = row.get('userId')
            amount = abs(float(row.get('amount', 0)))
            user_type = row.get('user_type')
            transaction_month = row.get('transaction_month')
            transaction_week = row.get('transaction_week')
            avg_amount_before = row.get('avg_amount_before')
            avg_amount_after = row.get('avg_amount_after')
            avg_freq_before = row.get('avg_freq_before_per_week')
            avg_freq_after = row.get('avg_freq_after_per_week')
            
            if not user_id or not transaction_month:
                continue
                
            # Parse transaction month for grouping
            try:
                # The transaction_month is now a date object from PostgreSQL, so we can parse it directly
                if isinstance(transaction_month, str):
                    dt = datetime.strptime(transaction_month.split(' ')[0], '%Y-%m-%d')
                else:
                    dt = transaction_month
                # Only process 2025 transactions for monthly stats
                if dt.year == 2025:
                    month_key = (dt.year, dt.month)
                else:
                    month_key = None
            except:
                continue
            
            # Parse transaction week for grouping
            week_key = None
            if transaction_week:
                try:
                    # The transaction_week is now a date object from PostgreSQL, so we can parse it directly
                    if isinstance(transaction_week, str):
                        week_dt = datetime.strptime(transaction_week.split(' ')[0], '%Y-%m-%d')
                    else:
                        week_dt = transaction_week
                    # Include all weeks (all time weekly stats)
                    # Use the Monday date of the week as the key
                    week_key = week_dt.date()
                except:
                    pass
            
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
            
            # Add to weekly stats (all time)
            if week_key:
                weekly_stats[week_key]['total_users'].add(user_id)
                weekly_stats[week_key]['total_spend'] += amount
                if user_type == 'new':
                    weekly_stats[week_key]['new_users'].add(user_id)
                    weekly_stats[week_key]['new_spend'] += amount
                elif user_type == 'existing':
                    weekly_stats[week_key]['existing_users'].add(user_id)
                    weekly_stats[week_key]['existing_spend'] += amount
                elif user_type == 'reactivated':
                    weekly_stats[week_key]['reactivated_users'].add(user_id)
                    weekly_stats[week_key]['reactivated_spend'] += amount
                
            # Add to overall stats (all years)
            overall_stats['total_users'].add(user_id)
            overall_stats['total_spend'] += amount
            
            # Collect values for averaging (only add once per user)
            # ONLY for existing and reactivated users (exclude new users)
            if user_id not in overall_stats.get('_processed_users', set()) and user_type in ['existing', 'reactivated']:
                # Amount values
                if avg_amount_before and avg_amount_before.strip():
                    try:
                        avg_before_val = abs(float(avg_amount_before))
                        if avg_before_val > 0:
                            overall_stats['avg_amount_before_values'].append(avg_before_val)
                            overall_stats['median_amount_before_values'].append(avg_before_val)
                    except:
                        pass
                if avg_amount_after and avg_amount_after.strip():
                    try:
                        avg_after_val = abs(float(avg_amount_after))
                        if avg_after_val > 0:
                            overall_stats['avg_amount_after_values'].append(avg_after_val)
                            overall_stats['median_amount_after_values'].append(avg_after_val)
                    except:
                        pass
                
                # Collect frequency values from cleaned user stats
                if avg_freq_before and avg_freq_before.strip():
                    try:
                        freq_before_val = float(avg_freq_before)
                        if freq_before_val > 0:
                            overall_stats['avg_freq_before_values'].append(freq_before_val)
                            # For median calculation, we'll use the same values (simplified approach)
                            overall_stats['median_freq_before_values'].append(freq_before_val)
                    except:
                        pass
                        
                if avg_freq_after and avg_freq_after.strip():
                    try:
                        freq_after_val = float(avg_freq_after)
                        if freq_after_val > 0:
                            overall_stats['avg_freq_after_values'].append(freq_after_val)
                            # For median calculation, we'll use the same values (simplified approach)
                            overall_stats['median_freq_after_values'].append(freq_after_val)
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
    monthly_output_dir = "public/data/monthly_impact_stats"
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

    # Write weekly stats (all time)
    weekly_output_dir = "public/data/weekly_impact_stats"
    os.makedirs(weekly_output_dir, exist_ok=True)
    weekly_output = f'{weekly_output_dir}/{csv_prefix}_weekly_impact_stats.csv'
    with open(weekly_output, 'w', newline='') as outfile:
        fieldnames = [
            'WeekYear', 'NumberNew', 'NumberReactive', 'NumberExisting',
            'ValueNew', 'ValueReactive', 'ValueExisting', 'TotalUsers', 'TotalValue', 'CappedAmount'
        ]
        writer = csv.DictWriter(outfile, fieldnames=fieldnames)
        writer.writeheader()
        
        # Get merchant cap information
        weekly_cap = get_merchant_weekly_cap(merchant_name)
        
        for week_date in sorted(weekly_stats.keys()):
            stats = weekly_stats[week_date]
            week_year = str(week_date)
            total_value = stats['total_spend']
            
            # Calculate capped amount
            if weekly_cap and is_merchant_capped_for_week(merchant_name, week_year):
                # Merchant has a cap and this week is capped
                capped_amount = min(total_value, weekly_cap)
            else:
                # No cap or this week is not capped
                capped_amount = total_value
            
            writer.writerow({
                'WeekYear': week_year,
                'NumberNew': len(stats['new_users']),
                'NumberReactive': len(stats['reactivated_users']),
                'NumberExisting': len(stats['existing_users']),
                'ValueNew': round(stats['new_spend'], 2),
                'ValueReactive': round(stats['reactivated_spend'], 2),
                'ValueExisting': round(stats['existing_spend'], 2),
                'TotalUsers': len(stats['total_users']),
                'TotalValue': round(total_value, 2),
                'CappedAmount': round(capped_amount, 2)
            })

    # Calculate total capped amount from weekly stats
    total_capped_amount = 0
    weekly_cap = get_merchant_weekly_cap(merchant_name)
    
    for week_date in weekly_stats.keys():
        week_year = str(week_date)
        total_value = weekly_stats[week_date]['total_spend']
        
        if weekly_cap and is_merchant_capped_for_week(merchant_name, week_year):
            # Merchant has a cap and this week is capped
            capped_amount = min(total_value, weekly_cap)
        else:
            # No cap or this week is not capped
            capped_amount = total_value
            
        total_capped_amount += capped_amount

    # Write overall stats
    overall_output_dir = "public/data/overall_impact_stats"
    os.makedirs(overall_output_dir, exist_ok=True)
    overall_output = f'{overall_output_dir}/{csv_prefix}_overall_impact_stats.csv'
    with open(overall_output, 'w', newline='') as outfile:
        fieldnames = [
            'total_users', 'new_users_count', 'existing_users_count', 'reactivated_users_count',
            'new_spend', 'existing_spend', 'reactivated_spend', 'total_spend', 'capped_amount',
            'avg_amount_before', 'avg_amount_after', 'median_amount_before', 'median_amount_after',
            'avg_freq_before_per_week', 'avg_freq_after_per_week', 'avg_freq_change_ratio',
            'median_freq_before_per_week', 'median_freq_after_per_week', 'median_freq_change_ratio',
            'total_value_before_per_month', 'total_value_after_per_month', 'change_in_total_value'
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
        
        # Calculate medians
        median_amount_before = 0
        if overall_stats['median_amount_before_values']:
            median_amount_before = median(overall_stats['median_amount_before_values'])
        
        median_amount_after = 0
        if overall_stats['median_amount_after_values']:
            median_amount_after = median(overall_stats['median_amount_after_values'])
        
        # Calculate frequency averages
        avg_freq_before = 0
        if overall_stats['avg_freq_before_values']:
            avg_freq_before = sum(overall_stats['avg_freq_before_values']) / len(overall_stats['avg_freq_before_values'])
        
        avg_freq_after = 0
        if overall_stats['avg_freq_after_values']:
            avg_freq_after = sum(overall_stats['avg_freq_after_values']) / len(overall_stats['avg_freq_after_values'])
        
        # Calculate frequency medians
        median_freq_before = 0
        if overall_stats['median_freq_before_values']:
            median_freq_before = median(overall_stats['median_freq_before_values'])
        
        median_freq_after = 0
        if overall_stats['median_freq_after_values']:
            median_freq_after = median(overall_stats['median_freq_after_values'])
        
        # Calculate change ratios
        avg_freq_change_ratio = (avg_freq_after / avg_freq_before) if avg_freq_before > 0 else None
        median_freq_change_ratio = (median_freq_after / median_freq_before) if median_freq_before > 0 else None
        
        # Calculate total values per month
        total_value_before = median_freq_before * 4 * median_amount_before if median_freq_before > 0 and median_amount_before > 0 else 0
        total_value_after = median_freq_after * 4 * median_amount_after if median_freq_after > 0 and median_amount_after > 0 else 0
        
        # Calculate change in total value (after minus before)
        change_in_total_value = total_value_after - total_value_before
        
        writer.writerow({
            'total_users': len(overall_stats['total_users']),
            'new_users_count': len(overall_stats['new_users']),
            'existing_users_count': len(overall_stats['existing_users']),
            'reactivated_users_count': len(overall_stats['reactivated_users']),
            'new_spend': round(overall_stats['new_spend'], 2),
            'existing_spend': round(overall_stats['existing_spend'], 2),
            'reactivated_spend': round(overall_stats['reactivated_spend'], 2),
            'total_spend': round(overall_stats['total_spend'], 2),
            'capped_amount': round(total_capped_amount, 2),
            'avg_amount_before': round(avg_amount_before, 2),
            'avg_amount_after': round(avg_amount_after, 2),
            'median_amount_before': round(median_amount_before, 2),
            'median_amount_after': round(median_amount_after, 2),
            'avg_freq_before_per_week': round(avg_freq_before, 3),
            'avg_freq_after_per_week': round(avg_freq_after, 3),
            'avg_freq_change_ratio': round(avg_freq_change_ratio, 3) if avg_freq_change_ratio is not None else None,
            'median_freq_before_per_week': round(median_freq_before, 3),
            'median_freq_after_per_week': round(median_freq_after, 3),
            'median_freq_change_ratio': round(median_freq_change_ratio, 3) if median_freq_change_ratio is not None else None,
            'total_value_before_per_month': round(total_value_before, 2),
            'total_value_after_per_month': round(total_value_after, 2),
            'change_in_total_value': round(change_in_total_value, 2)
        })

    print(f'Wrote {monthly_output}, {weekly_output} and {overall_output} with impact statistics for {merchant_name}.') 