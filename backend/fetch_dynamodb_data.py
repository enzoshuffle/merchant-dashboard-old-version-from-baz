import boto3
import csv
import os
import pandas as pd
from typing import Optional

# Configuration
TABLE_NAME = "transactions"
REGION = "eu-west-1"
PROFILE = "read-dynamo"
PAGE_SIZE = 200
MAX_PAGES = None


# Fields to extract from DynamoDB
FIELDS = [
    "transactionId",
    "accountId",
    "amount",
    "bookingDateTime",
    "createdAt",
    "id",
    "merchantId",
    "merchantName",
    "transactionInformation",
    "transactionStatus",
    "updatedAt"
]

def fetch_all_transactions(entity_type: str = "transaction", max_pages: Optional[int] = None):
    """
    Fetch all transactions from DynamoDB and return as a list of dictionaries
    """
    # Initialize DynamoDB client
    session = boto3.Session(profile_name=PROFILE, region_name=REGION)
    dynamodb = session.client('dynamodb')
    
    all_transactions = []
    
    try:
        # Build the PartiQL query
        query = f'SELECT {", ".join(FIELDS)} FROM "{TABLE_NAME}" WHERE "__edb_e__" = ?'
        parameters = [{"S": entity_type}]
        
        page_count = 0
        total_count = 0
        last_evaluated_key = None
        
        while True:
            # Prepare the request
            request = {
                'Statement': query,
                'Parameters': parameters,
                'Limit': PAGE_SIZE
            }
            
            if last_evaluated_key:
                request['NextToken'] = last_evaluated_key
            
            # Execute the query
            response = dynamodb.execute_statement(**request)
            items = response.get('Items', [])
            
            if not items:
                break
            
            # Process items
            for item in items:
                transaction = {}
                for field in FIELDS:
                    value = ""
                    if field in item:
                        field_item = item[field]
                        if "S" in field_item:
                            value = field_item["S"]
                        elif "N" in field_item:
                            value = field_item["N"]
                    transaction[field] = value
                all_transactions.append(transaction)
            
            total_count += len(items)
            print(f"Page {page_count}: Fetched {len(items)} items (Total so far: {total_count})")
            
            # Check if we should continue
            last_evaluated_key = response.get('NextToken')
            page_count += 1
            
            if max_pages and page_count >= max_pages:
                break
                
            if not last_evaluated_key:
                break
        
        print(f"Processed {page_count} pages, total transactions: {len(all_transactions)}")
        return all_transactions
        
    except Exception as e:
        print(f"Error: {e}")
        return []

def save_transactions_to_files(transactions: list, output_dir: str = "backend/csv_results"):
    """
    Save transactions to both CSV and Parquet files
    """
    # Create output directory if it doesn't exist
    os.makedirs(output_dir, exist_ok=True)
    
    if not transactions:
        print("No transactions to save")
        return
    
    # Convert to DataFrame
    df = pd.DataFrame(transactions)
    
    # Save as CSV
    #csv_path = os.path.join(output_dir, "all_transactions.csv")
    #df.to_csv(csv_path, index=False)
    #print(f"Saved {len(transactions)} transactions to {csv_path}")
    
    # Save as Parquet
    parquet_path = os.path.join(output_dir, "all_transactions.parquet")
    df.to_parquet(parquet_path, index=False)
    print(f"Saved {len(transactions)} transactions to {parquet_path}")

def main():
    """
    Main function to fetch and save all transactions
    """
    print("Fetching all transactions from DynamoDB...")
    transactions = fetch_all_transactions(max_pages=MAX_PAGES)
    
    if transactions:
        print("Saving transactions to files...")
        save_transactions_to_files(transactions)
        print("Done!")
    else:
        print("No transactions fetched")

if __name__ == "__main__":
    main() 