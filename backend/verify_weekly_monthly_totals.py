#!/usr/bin/env python3
"""
Verification script to check that weekly impact stats add up to monthly impact stats.
This script compares the totals from weekly and monthly CSV files to ensure data consistency.
"""

import csv
import os
from collections import defaultdict
from merchant_config import MERCHANT_CONFIG, get_csv_prefix

def load_impact_stats(csv_file):
    """Load impact stats from a CSV file and return aggregated totals."""
    if not os.path.exists(csv_file):
        print(f"File not found: {csv_file}")
        return None
    
    totals = {
        'total_users': 0,
        'new_users': 0,
        'existing_users': 0,
        'reactivated_users': 0,
        'total_spend': 0,
        'new_spend': 0,
        'existing_spend': 0,
        'reactivated_spend': 0
    }
    
    with open(csv_file, 'r', newline='') as infile:
        reader = csv.DictReader(infile)
        for row in reader:
            # For monthly stats
            if 'MonthYear' in row:
                totals['total_users'] += int(row.get('TotalUsers', 0))
                totals['new_users'] += int(row.get('NumberNew', 0))
                totals['existing_users'] += int(row.get('NumberExisting', 0))
                totals['reactivated_users'] += int(row.get('NumberReactive', 0))
                totals['total_spend'] += float(row.get('TotalValue', 0))
                totals['new_spend'] += float(row.get('ValueNew', 0))
                totals['existing_spend'] += float(row.get('ValueExisting', 0))
                totals['reactivated_spend'] += float(row.get('ValueReactive', 0))
            
            # For weekly stats
            elif 'WeekYear' in row:
                totals['total_users'] += int(row.get('TotalUsers', 0))
                totals['new_users'] += int(row.get('NumberNew', 0))
                totals['existing_users'] += int(row.get('NumberExisting', 0))
                totals['reactivated_users'] += int(row.get('NumberReactive', 0))
                totals['total_spend'] += float(row.get('TotalValue', 0))
                totals['new_spend'] += float(row.get('ValueNew', 0))
                totals['existing_spend'] += float(row.get('ValueExisting', 0))
                totals['reactivated_spend'] += float(row.get('ValueReactive', 0))
    
    return totals

def verify_merchant_stats(merchant_name):
    """Verify that weekly stats add up to monthly stats for a merchant."""
    csv_prefix = get_csv_prefix(merchant_name)
    
    monthly_file = f'public/data/monthly_impact_stats/{csv_prefix}_monthly_impact_stats_2025.csv'
    weekly_file = f'public/data/weekly_impact_stats/{csv_prefix}_weekly_impact_stats_2025.csv'
    
    print(f"\n=== Verifying {merchant_name} ===")
    
    monthly_totals = load_impact_stats(monthly_file)
    weekly_totals = load_impact_stats(weekly_file)
    
    if monthly_totals is None or weekly_totals is None:
        print(f"Could not load data for {merchant_name}")
        return False
    
    print(f"Monthly totals: {monthly_totals}")
    print(f"Weekly totals:  {weekly_totals}")
    
    # Check if totals match (with small tolerance for floating point differences)
    # Note: User counts will naturally differ because users can appear in multiple weeks
    # We only compare spend totals, not user counts
    tolerance = 0.01
    matches = True
    
    # Only compare spend totals, not user counts
    spend_keys = ['total_spend', 'new_spend', 'existing_spend', 'reactivated_spend']
    
    for key in spend_keys:
        monthly_val = monthly_totals[key]
        weekly_val = weekly_totals[key]
        diff = abs(monthly_val - weekly_val)
        
        if diff > tolerance:
            print(f"❌ MISMATCH in {key}: Monthly={monthly_val}, Weekly={weekly_val}, Diff={diff}")
            matches = False
        else:
            print(f"✅ {key}: Monthly={monthly_val}, Weekly={weekly_val}")
    
    # Show user count differences for information (these are expected to differ)
    user_keys = ['total_users', 'new_users', 'existing_users', 'reactivated_users']
    print("\nUser count differences (expected - users can appear in multiple weeks):")
    for key in user_keys:
        monthly_val = monthly_totals[key]
        weekly_val = weekly_totals[key]
        diff = weekly_val - monthly_val
        print(f"ℹ️  {key}: Monthly={monthly_val}, Weekly={weekly_val}, Diff={diff}")
    
    return matches

def main():
    """Main verification function."""
    print("Verifying that weekly impact stats add up to monthly impact stats...")
    
    all_match = True
    
    for merchant_name in MERCHANT_CONFIG.keys():
        if not verify_merchant_stats(merchant_name):
            all_match = False
    
    print(f"\n{'='*50}")
    if all_match:
        print("✅ All verifications passed! Weekly totals match monthly totals.")
    else:
        print("❌ Some verifications failed. Check the output above for details.")
    
    return all_match

if __name__ == "__main__":
    main()
