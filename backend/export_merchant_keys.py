import csv
import os
from merchant_config import MERCHANT_CONFIG

# Get all merchant keys
merchant_keys = list(MERCHANT_CONFIG.keys())

# Write to CSV
output_file = 'backend/csv_results/merchant_keys.csv'
os.makedirs('backend/csv_results', exist_ok=True)
with open(output_file, 'w', newline='') as csvfile:
    writer = csv.writer(csvfile)
    writer.writerow(['Merchant Name'])  # Header
    for merchant in merchant_keys:
        writer.writerow([merchant])

print(f"Exported {len(merchant_keys)} merchant keys to {output_file}")
print("Merchant names:")
for merchant in merchant_keys:
    print(f"  - {merchant}") 