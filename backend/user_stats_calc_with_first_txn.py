import csv
from datetime import datetime, date, timedelta
from collections import defaultdict
from merchant_config import MERCHANT_CONFIG, get_csv_prefix, get_merchant_venue_type, get_merchant_on_app_date
from user_classification_config import get_yearly_threshold, calculate_prorated_threshold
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

def load_user_first_transactions():
    """Load user first transaction dates from the CSV file"""
    first_txn_file = "backend/csv_results/user_first_transactions.csv"
    user_first_txn = {}
    
    if os.path.exists(first_txn_file):
        with open(first_txn_file, 'r', newline='') as infile:
            reader = csv.DictReader(infile)
            for row in reader:
                user_id = row.get('userId')
                first_date = row.get('first_transaction_date')
                if user_id and first_date:
                    user_first_txn[user_id] = first_date
        print(f"Loaded first transaction dates for {len(user_first_txn):,} users")
    else:
        print(f"Warning: First transaction file not found: {first_txn_file}")
    
    return user_first_txn

# Process each merchant
for merchant_name in MERCHANT_CONFIG.keys():
    csv_prefix = get_csv_prefix(merchant_name)
    
    # Load user first transaction dates
    user_first_transactions = load_user_first_transactions()
    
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
        'last_transaction_after': None,
        'transaction_dates_before': [],
        'transaction_dates_after': []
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
                stats['transaction_dates_before'].append(transaction_date)
                days_diff = (user_created_date_only - transaction_date_only).days
                if days_diff > 365:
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
                stats['transaction_dates_after'].append(transaction_date)
                if stats['first_transaction_after'] is None or transaction_date < stats['first_transaction_after']:
                    stats['first_transaction_after'] = transaction_date
                if stats['last_transaction_after'] is None or transaction_date > stats['last_transaction_after']:
                    stats['last_transaction_after'] = transaction_date

    # Get merchant venue type and on-app date
    venue_type = get_merchant_venue_type(merchant_name)
    yearly_threshold = get_yearly_threshold(venue_type)
    
    # Get merchant on-app date from configuration
    on_app_date_str = get_merchant_on_app_date(merchant_name)
    if on_app_date_str:
        merchant_on_app_date = parse_date(on_app_date_str)
        if merchant_on_app_date is None:
            # Fallback to 2024-01-01 if parsing fails
            merchant_on_app_date = datetime(2024, 9, 1)
    else:
        # Fallback to 2024-01-01 if no on-app date configured
        merchant_on_app_date = datetime(2024, 9, 1)
    
    # Calculate final stats and classifications
    final_stats = []
    for user_id, stats in user_stats.items():
        if stats['before_count'] == 0 and stats['after_count'] == 0:
            continue
            
        avg_before = sum(stats['before_amounts']) / len(stats['before_amounts']) if stats['before_amounts'] else 0
        avg_after = sum(stats['after_amounts']) / len(stats['after_amounts']) if stats['after_amounts'] else 0
        
        # Skip users with no transactions after user_created_at
        if stats['after_count'] == 0:
            continue
        
        # NEW CLASSIFICATION LOGIC
        # Get first DynamoDB transaction date for this user
        first_dynamodb_transaction = user_first_transactions.get(user_id, '')
        
        if not first_dynamodb_transaction:
            user_type = 'unknown'
        else:
            # Calculate transaction history length
            first_dynamodb_date = parse_date(first_dynamodb_transaction)
            user_created_date = parse_date(stats['user_created_at'])
            
            if not first_dynamodb_date or not user_created_date:
                user_type = 'unknown'
            else:
                # Calculate txn_history_length (min of 365 days or actual history length)
                txn_history_length_days = min(365, (user_created_date - first_dynamodb_date).days)
                
                # Calculate the cutoff date (merchant on-app date or user created date, whichever is later)
                cutoff_date = max(merchant_on_app_date, user_created_date)
                
                # Count transactions before the cutoff date within txn_history_length
                # We need to re-examine the transactions to count only those within the proper time window
                transactions_before_cutoff = 0
                cutoff_start_date = cutoff_date - timedelta(days=txn_history_length_days)
                
                # Re-process transactions to count only those in the proper window
                for transaction_date in stats.get('transaction_dates_before', []):
                    if cutoff_start_date <= transaction_date < cutoff_date:
                        transactions_before_cutoff += 1
                
                # Calculate prorated threshold
                prorated_threshold = calculate_prorated_threshold(yearly_threshold, txn_history_length_days)
                
                # Classify user
                if transactions_before_cutoff == 0:
                    user_type = 'new'
                elif transactions_before_cutoff >= prorated_threshold:
                    user_type = 'existing'
                else:
                    user_type = 'reactivated'
        
        # Frequency calculations (original logic)
        avg_freq_before_per_week = None
        if stats['before_count'] > 0 and stats['first_transaction_before']:
            days_before = (parse_date(stats['user_created_at']) - stats['first_transaction_before']).days
            if days_before > 0:
                avg_freq_before_per_week = (stats['before_count'] / days_before) * 7
                
        avg_freq_after_per_week = None
        if stats['after_count'] > 0 and stats['first_transaction_after']:
            days_after = (date.today() - stats['first_transaction_after'].date()).days
            if days_after > 0:
                avg_freq_after_per_week = (stats['after_count'] / days_after) * 7

        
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
            'user_type': user_type,
            'total_spend': round(total_spend, 2),
            'spend_trend': spend_trend,
            'first_dynamodb_transaction': first_dynamodb_transaction,
            'avg_freq_before_per_week': round(avg_freq_before_per_week, 2) if avg_freq_before_per_week is not None else None,
            'avg_freq_after_per_week': round(avg_freq_after_per_week, 2) if avg_freq_after_per_week is not None else None
        })

    # Save as csv
    output_dir = "backend/csv_results/user_stats_csvs"
    os.makedirs(output_dir, exist_ok=True)
    output_file = f'{output_dir}/{csv_prefix}_user_stats.csv'
    with open(output_file, 'w', newline='') as outfile:
        fieldnames = [
            'user_id', 'user_created_at', 'avg_amount_before', 'avg_amount_after',
            'transactions_before_historic', 'transactions_before_recent', 'transactions_before', 'transactions_after',
            'user_type', 'total_spend', 'spend_trend', 'first_dynamodb_transaction',
            'avg_freq_before_per_week', 'avg_freq_after_per_week'
        ]
        writer = csv.DictWriter(outfile, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(final_stats)

    print(f'Wrote {output_file} with user statistics, classifications, and first DynamoDB transaction dates for {merchant_name}.')
