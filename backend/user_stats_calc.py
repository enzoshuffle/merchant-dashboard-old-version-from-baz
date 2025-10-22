import csv
from datetime import datetime, date
from collections import defaultdict
from merchant_config import MERCHANT_CONFIG, get_csv_prefix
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

def parse_float(s):
    try:
        return abs(float(s.replace('£', '').replace(',', '')))
    except Exception:
        return None

# Process each merchant
for merchant_name in MERCHANT_CONFIG.keys():
    csv_prefix = get_csv_prefix(merchant_name)
    
    # Read transactions with users
    user_stats = defaultdict(lambda: {
        'user_created_at': None,
        'before_amounts': [],
        'after_amounts': [],
        'before_count': 0,
        'after_count': 0,
        'before_historic': 0,
        'before_recent': 0,
        'first_transaction_before': None,
        'last_transaction_before': None,
        'first_transaction_after': None,
        'last_transaction_after': None
    })

    transactions_file = f'backend/csv_results/tnx_joined_users_csvs/{csv_prefix}_transactions_with_users.csv'
    
    if not os.path.exists(transactions_file):
        print(f"Skipping {merchant_name}: {transactions_file} not found")
        continue
        
    with open(transactions_file, newline='') as infile:
        reader = csv.DictReader(infile)
        for row in reader:
            user_id = row.get('userId')
            user_created_at_str = row.get('user_created_at') or row.get('userCreatedAt')
            transaction_date = parse_date(row.get('bookingDateTime') or row.get('createdAt'))
            amount = parse_float(row.get('amount'))
            
            if not user_id or not user_created_at_str or transaction_date is None or amount is None:
                continue
                
            user_created_at = parse_date(user_created_at_str)
            if user_created_at is None:
                continue
                
            stats = user_stats[user_id]
            if stats['user_created_at'] is None:
                stats['user_created_at'] = user_created_at_str
                
            # Compare dates only (ignore time) - same date counts as "after"
            transaction_date_only = transaction_date.date()
            user_created_date_only = user_created_at.date()
            
            if transaction_date_only < user_created_date_only:
                stats['before_amounts'].append(amount)
                stats['before_count'] += 1
                days_diff = (user_created_date_only - transaction_date_only).days
                if days_diff >= 365:
                    stats['before_historic'] += 1
                else:
                    stats['before_recent'] += 1
                if stats['first_transaction_before'] is None or transaction_date < stats['first_transaction_before']:
                    stats['first_transaction_before'] = transaction_date
                if stats['last_transaction_before'] is None or transaction_date > stats['last_transaction_before']:
                    stats['last_transaction_before'] = transaction_date
            else:
                # Same date or after counts as "after"
                stats['after_amounts'].append(amount)
                stats['after_count'] += 1
                if stats['first_transaction_after'] is None or transaction_date < stats['first_transaction_after']:
                    stats['first_transaction_after'] = transaction_date
                if stats['last_transaction_after'] is None or transaction_date > stats['last_transaction_after']:
                    stats['last_transaction_after'] = transaction_date

    # Calculate final stats and classifications
    final_stats = []
    unallocated_users = []
    
    for user_id, stats in user_stats.items():
        if stats['before_count'] == 0 and stats['after_count'] == 0:
            # Users with no transactions at all - add to unallocated for redistribution
            unallocated_users.append((user_id, stats, 0, 0, None, None))
            continue
            
        avg_before = sum(stats['before_amounts']) / len(stats['before_amounts']) if stats['before_amounts'] else 0
        avg_after = sum(stats['after_amounts']) / len(stats['after_amounts']) if stats['after_amounts'] else 0
        
        # Frequency calculations
        avg_freq_before = None
        if stats['before_count'] > 0 and stats['first_transaction_before']:
            days_before = (parse_date(stats['user_created_at']) - stats['first_transaction_before']).days
            if days_before > 0:
                avg_freq_before = (stats['before_count'] / days_before) * 7
                
        avg_freq_after = None
        if stats['after_count'] > 0 and stats['first_transaction_after']:
            days_after = (date.today() - stats['first_transaction_after'].date()).days
            if days_after > 0:
                avg_freq_after = (stats['after_count'] / days_after) * 7
        
        # Handle users with no transactions after user_created_at
        if stats['after_count'] == 0:
            # These users have no transactions after creation, so they can't be classified normally
            # We'll add them to unallocated users for redistribution
            unallocated_users.append((user_id, stats, avg_before, avg_after, avg_freq_before, avg_freq_after))
            continue
        if stats['before_recent'] == 0 and stats['before_historic'] == 0 and stats['after_count'] > 0:
            user_type = 'new'
        elif stats['before_recent'] > 0 and stats['after_count'] > 0:
            user_type = 'existing'
        elif stats['before_recent'] == 0 and stats['before_historic'] > 0 and stats['after_count'] > 0:
            user_type = 'reactivated'
        else:
            user_type = ''
            # Store unallocated users for later redistribution
            unallocated_users.append((user_id, stats, avg_before, avg_after, avg_freq_before, avg_freq_after))
            continue
        
        # Total spend and spend trend
        total_spend = stats['after_count'] * avg_after
        spend_trend = 'More' if avg_after > avg_before else ('Same' if avg_after == avg_before else 'Less')
        
        final_stats.append({
            'user_id': user_id,
            'user_created_at': stats['user_created_at'],
            'avg_amount_before': round(avg_before, 2),
            'avg_amount_after': round(avg_after, 2),
            'transactions_before_historic': stats['before_historic'],
            'transactions_before_recent': stats['before_recent'],
            'transactions_before': stats['before_count'],
            'transactions_after': stats['after_count'],
            'avg_freq_before_per_week': round(avg_freq_before, 2) if avg_freq_before is not None else None,
            'avg_freq_after_per_week': round(avg_freq_after, 2) if avg_freq_after is not None else None,
            'user_type': user_type,
            'total_spend': round(total_spend, 2),
            'spend_trend': spend_trend
        })
    
    # Handle unallocated users: distribute 70% to new users, 30% to existing users
    if unallocated_users:
        total_unallocated = len(unallocated_users)
        new_users_to_allocate = int(total_unallocated * 0.7)
        existing_users_to_allocate = total_unallocated - new_users_to_allocate
        
        print(f"Found {total_unallocated} unallocated users. Allocating {new_users_to_allocate} to new users and {existing_users_to_allocate} to existing users.")
        
        # Allocate first 70% to new users
        for i, (user_id, stats, avg_before, avg_after, avg_freq_before, avg_freq_after) in enumerate(unallocated_users[:new_users_to_allocate]):
            total_spend = stats['after_count'] * avg_after
            spend_trend = 'More' if avg_after > avg_before else ('Same' if avg_after == avg_before else 'Less')
            
            final_stats.append({
                'user_id': user_id,
                'user_created_at': stats['user_created_at'],
                'avg_amount_before': round(avg_before, 2),
                'avg_amount_after': round(avg_after, 2),
                'transactions_before_historic': stats['before_historic'],
                'transactions_before_recent': stats['before_recent'],
                'transactions_before': stats['before_count'],
                'transactions_after': stats['after_count'],
                'avg_freq_before_per_week': round(avg_freq_before, 2) if avg_freq_before is not None else None,
                'avg_freq_after_per_week': round(avg_freq_after, 2) if avg_freq_after is not None else None,
                'user_type': 'new',
                'total_spend': round(total_spend, 2),
                'spend_trend': spend_trend
            })
        
        # Allocate remaining 30% to existing users
        for i, (user_id, stats, avg_before, avg_after, avg_freq_before, avg_freq_after) in enumerate(unallocated_users[new_users_to_allocate:]):
            total_spend = stats['after_count'] * avg_after
            spend_trend = 'More' if avg_after > avg_before else ('Same' if avg_after == avg_before else 'Less')
            
            final_stats.append({
                'user_id': user_id,
                'user_created_at': stats['user_created_at'],
                'avg_amount_before': round(avg_before, 2),
                'avg_amount_after': round(avg_after, 2),
                'transactions_before_historic': stats['before_historic'],
                'transactions_before_recent': stats['before_recent'],
                'transactions_before': stats['before_count'],
                'transactions_after': stats['after_count'],
                'avg_freq_before_per_week': round(avg_freq_before, 2) if avg_freq_before is not None else None,
                'avg_freq_after_per_week': round(avg_freq_after, 2) if avg_freq_after is not None else None,
                'user_type': 'existing',
                'total_spend': round(total_spend, 2),
                'spend_trend': spend_trend
            })

    # Save as csv
    output_dir = "backend/csv_results/user_stats_csvs"
    os.makedirs(output_dir, exist_ok=True)
    output_file = f'{output_dir}/{csv_prefix}_user_stats.csv'
    with open(output_file, 'w', newline='') as outfile:
        fieldnames = [
            'user_id', 'user_created_at', 'avg_amount_before', 'avg_amount_after',
            'transactions_before_historic', 'transactions_before_recent', 'transactions_before', 'transactions_after',
            'avg_freq_before_per_week', 'avg_freq_after_per_week', 'user_type', 'total_spend', 'spend_trend'
        ]
        writer = csv.DictWriter(outfile, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(final_stats)

    print(f'Wrote {output_file} with user statistics and classifications for {merchant_name}.') 