import csv
import os
from merchant_config import GROUP_CONFIG, get_group_merchants, get_group_names, get_csv_prefix

def calculate_group_totals():
    """Calculate total spend for each group by summing merchant totals"""
    
    # Dictionary to store group totals
    group_totals = {}
    
    # Initialize group totals
    for group_name in get_group_names():
        group_totals[group_name] = {
            'total_spend': 0,
            'capped_spend': 0,
            'merchants_processed': [],
            'merchants_missing': []
        }
    
    # Process each group
    for group_name in get_group_names():
        print(f"\nProcessing group: {group_name}")
        merchants = get_group_merchants(group_name)
        print(f"  Merchants in group: {merchants}")
        
        # Process each merchant in the group
        for merchant_name in merchants:
            csv_prefix = get_csv_prefix(merchant_name)
            overall_stats_file = f'public/data/overall_impact_stats/{csv_prefix}_overall_impact_stats.csv'
            
            if os.path.exists(overall_stats_file):
                # Read the overall stats CSV
                with open(overall_stats_file, 'r', newline='') as csvfile:
                    reader = csv.DictReader(csvfile)
                    for row in reader:
                        total_spend = abs(float(row.get('total_spend', 0)))
                        capped_amount = abs(float(row.get('capped_amount', 0)))
                        group_totals[group_name]['total_spend'] += total_spend
                        group_totals[group_name]['capped_spend'] += capped_amount
                        group_totals[group_name]['merchants_processed'].append(csv_prefix)
                        print(f"    {merchant_name}: £{total_spend:.2f} (capped: £{capped_amount:.2f})")
                        break  # Only read the first row (should be only one)
            else:
                print(f"    {merchant_name}: File not found - {overall_stats_file}")
                group_totals[group_name]['merchants_missing'].append(merchant_name)
        
        print(f"  Group total: £{group_totals[group_name]['total_spend']:.2f} (capped: £{group_totals[group_name]['capped_spend']:.2f})")
    
    # Write group totals to CSV
    output_file = 'public/data/loan_remaining_csv/group_totals.csv'
    os.makedirs('public/data/loan_remaining_csv', exist_ok=True)
    
    with open(output_file, 'w', newline='') as csvfile:
        fieldnames = ['Group Name', 'Total Spend', 'Capped Spend', 'Merchants Processed', 'Merchants Missing']
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()
        
        for group_name, data in group_totals.items():
            writer.writerow({
                'Group Name': group_name,
                'Total Spend': round(data['total_spend'], 2),
                'Capped Spend': round(data['capped_spend'], 2),
                'Merchants Processed': ', '.join(data['merchants_processed']),
                'Merchants Missing': ', '.join(data['merchants_missing'])
            })
    
    print(f"\nGroup totals written to: {output_file}")
    
    # Write group totals with loan credits to a new CSV
    output_file_credits = 'public/data/loan_remaining_csv/group_totals_with_credits.csv'
    with open(output_file_credits, 'w', newline='') as csvfile:
        fieldnames = ['Group Name', 'Total Spend', 'Capped Spend', 'Loan Credits']
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()
        for group_name, data in group_totals.items():
            loan_credits = GROUP_CONFIG.get(group_name, {}).get('loan_credits', 0)
            writer.writerow({
                'Group Name': group_name,
                'Total Spend': round(data['total_spend'], 2),
                'Capped Spend': round(data['capped_spend'], 2),
                'Loan Credits': loan_credits
            })
    print(f"Group totals with loan credits written to: {output_file_credits}")

if __name__ == "__main__":
    calculate_group_totals() 