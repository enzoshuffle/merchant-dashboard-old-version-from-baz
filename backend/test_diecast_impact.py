"""
Quick test script to compute comprehensive impact stats for Pot Kettle Black
using cleaned user stats, matching the logic from impact_stats.py.

Only this file is modified per request.
"""

import csv
import os
from statistics import median
from datetime import datetime
from collections import defaultdict

# Merchant context
merchant_name = 'Pot Kettle Black'
csv_prefix = 'pot_kettle_black'

# File paths
cleaned_user_stats_file = (
    f'backend/csv_results/cleaned_user_stats_csvs/{csv_prefix}_cleaned_user_stats.csv'
)

if not os.path.exists(cleaned_user_stats_file):
    print(f"Error: {cleaned_user_stats_file} not found")
    raise SystemExit(1)

print(f"Calculating comprehensive impact stats for {merchant_name} from {cleaned_user_stats_file}")

# Overall stats (matching impact_stats.py structure)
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

# Process transactions (matching impact_stats.py logic)
with open(cleaned_user_stats_file, newline='') as infile:
    reader = csv.DictReader(infile)
    for row in reader:
        user_id = row.get('userId')
        amount = abs(float(row.get('amount', 0)))
        user_type = row.get('user_type')
        transaction_month = row.get('transaction_month')
        avg_amount_before = row.get('avg_amount_before')
        avg_amount_after = row.get('avg_amount_after')
        avg_freq_before = row.get('avg_freq_before_per_week')
        avg_freq_after = row.get('avg_freq_after_per_week')
        
        if not user_id or not user_type or not transaction_month:
            continue
            
        # Add to overall stats (all years)
        overall_stats['total_users'].add(user_id)
        overall_stats['total_spend'] += amount
        
        # Collect values for averaging (only add once per user)
        if user_id not in overall_stats.get('_processed_users', set()):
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
            
            # Frequency values
            if avg_freq_before and avg_freq_before.strip():
                try:
                    freq_before_val = float(avg_freq_before)
                    if freq_before_val > 0:
                        overall_stats['avg_freq_before_values'].append(freq_before_val)
                        overall_stats['median_freq_before_values'].append(freq_before_val)
                except:
                    pass
            if avg_freq_after and avg_freq_after.strip():
                try:
                    freq_after_val = float(avg_freq_after)
                    if freq_after_val > 0:
                        overall_stats['avg_freq_after_values'].append(freq_after_val)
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

# Calculate all metrics (matching impact_stats.py calculations)
print("\n=== COMPREHENSIVE IMPACT STATS ===")

# Basic user counts
print(f"Total users: {len(overall_stats['total_users'])}")
print(f"New users: {len(overall_stats['new_users'])}")
print(f"Existing users: {len(overall_stats['existing_users'])}")
print(f"Reactivated users: {len(overall_stats['reactivated_users'])}")

# Spend totals
print(f"\nSpend totals:")
print(f"New spend: £{overall_stats['new_spend']:.2f}")
print(f"Existing spend: £{overall_stats['existing_spend']:.2f}")
print(f"Reactivated spend: £{overall_stats['reactivated_spend']:.2f}")
print(f"Total spend: £{overall_stats['total_spend']:.2f}")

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

print(f"\n=== ORDER AMOUNTS ===")
print(f"Average amount before: £{avg_amount_before:.2f}")
print(f"Average amount after: £{avg_amount_after:.2f}")
print(f"Median amount before: £{median_amount_before:.2f}")
print(f"Median amount after: £{median_amount_after:.2f}")

print(f"\n=== FREQUENCY (per week) ===")
print(f"Average frequency before: {avg_freq_before:.3f}")
print(f"Average frequency after: {avg_freq_after:.3f}")
print(f"Average frequency change ratio: {avg_freq_change_ratio:.3f}" if avg_freq_change_ratio is not None else "Average frequency change ratio: N/A")
print(f"Median frequency before: {median_freq_before:.3f}")
print(f"Median frequency after: {median_freq_after:.3f}")
print(f"Median frequency change ratio: {median_freq_change_ratio:.3f}" if median_freq_change_ratio is not None else "Median frequency change ratio: N/A")

print(f"\n=== TOTAL VALUE PER MONTH ===")
print(f"Total value before: £{total_value_before:.2f}")
print(f"Total value after: £{total_value_after:.2f}")
print(f"Change in total value: £{change_in_total_value:.2f}")

print(f"\n=== DATA QUALITY ===")
print(f"Users with amount before data: {len(overall_stats['avg_amount_before_values'])}")
print(f"Users with amount after data: {len(overall_stats['avg_amount_after_values'])}")
print(f"Users with frequency before data: {len(overall_stats['avg_freq_before_values'])}")
print(f"Users with frequency after data: {len(overall_stats['avg_freq_after_values'])}")

# Save to CSV (matching impact_stats.py format)
output_dir = "public/data/test_csvs"
os.makedirs(output_dir, exist_ok=True)
output_file = f'{output_dir}/{csv_prefix}_test_impact_stats.csv'

with open(output_file, 'w', newline='') as outfile:
    fieldnames = [
        'total_users', 'new_users_count', 'existing_users_count', 'reactivated_users_count',
        'new_spend', 'existing_spend', 'reactivated_spend', 'total_spend',
        'avg_amount_before', 'avg_amount_after', 'median_amount_before', 'median_amount_after',
        'avg_freq_before_per_week', 'avg_freq_after_per_week', 'avg_freq_change_ratio',
        'median_freq_before_per_week', 'median_freq_after_per_week', 'median_freq_change_ratio',
        'total_value_before_per_month', 'total_value_after_per_month', 'change_in_total_value'
    ]
    writer = csv.DictWriter(outfile, fieldnames=fieldnames)
    writer.writeheader()
    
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

print(f"\n=== CSV OUTPUT ===")
print(f"Results saved to: {output_file}")
