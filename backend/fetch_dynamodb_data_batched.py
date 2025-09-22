import boto3
import csv
import os
import pandas as pd
from typing import Optional
import time

# Configuration
from batch_config import BATCH_SIZE, MAX_PAGES, PAGE_SIZE, BATCH_DELAY, PROGRESS_REPORT_INTERVAL

TABLE_NAME = "transactions"
REGION = "eu-west-1"
PROFILE = "read-dynamo"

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

def fetch_transactions_batch(start_page: int = 0, max_pages_in_batch: int = BATCH_SIZE, 
                           last_evaluated_key: Optional[str] = None) -> tuple:
    """
    Fetch a batch of transactions from DynamoDB
    Returns: (transactions_list, last_evaluated_key, pages_fetched)
    """
    # Initialize DynamoDB client
    session = boto3.Session(profile_name=PROFILE, region_name=REGION)
    dynamodb = session.client('dynamodb')
    
    all_transactions = []
    pages_fetched = 0
    
    try:
        # Build the PartiQL query
        query = f'SELECT {", ".join(FIELDS)} FROM "{TABLE_NAME}" WHERE "__edb_e__" = ?'
        parameters = [{"S": "transaction"}]
        
        current_page = start_page
        current_evaluated_key = last_evaluated_key
        
        while pages_fetched < max_pages_in_batch:
            # Check if we've reached the global max pages limit
            if MAX_PAGES and current_page >= MAX_PAGES:
                print(f"Reached global max pages limit ({MAX_PAGES}). Stopping batch fetch.")
                break
            
            # Prepare the request
            request = {
                'Statement': query,
                'Parameters': parameters,
                'Limit': PAGE_SIZE
            }
            
            if current_evaluated_key:
                request['NextToken'] = current_evaluated_key
            
            # Execute the query
            response = dynamodb.execute_statement(**request)
            items = response.get('Items', [])
            
            if not items:
                print("No more items found, stopping batch fetch")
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
            
            pages_fetched += 1
            current_page += 1
            current_evaluated_key = response.get('NextToken')
            
            # Progress update at configured interval
            if pages_fetched % PROGRESS_REPORT_INTERVAL == 0:
                print(f"Batch progress: {pages_fetched}/{max_pages_in_batch} pages, {len(all_transactions)} transactions")
            
            # Check if we should continue
            if not current_evaluated_key:
                print("No more pages available, stopping batch fetch")
                break
        
        print(f"Batch completed: {pages_fetched} pages, {len(all_transactions)} transactions")
        return all_transactions, current_evaluated_key, pages_fetched
        
    except Exception as e:
        print(f"Error in batch fetch: {e}")
        return [], last_evaluated_key, 0

def append_transactions_to_parquet(transactions: list, output_path: str):
    """
    Append transactions to existing parquet file or create new one
    """
    if not transactions:
        print("No transactions to append")
        return
    
    # Convert to DataFrame
    new_df = pd.DataFrame(transactions)
    
    # Check if file exists
    if os.path.exists(output_path):
        # Read existing data
        existing_df = pd.read_parquet(output_path)
        print(f"Appending {len(new_df)} transactions to existing {len(existing_df)} transactions")
        
        # Combine dataframes
        combined_df = pd.concat([existing_df, new_df], ignore_index=True)
    else:
        print(f"Creating new parquet file with {len(new_df)} transactions")
        combined_df = new_df
    
    # Save combined data
    combined_df.to_parquet(output_path, index=False)
    print(f"Saved {len(combined_df)} total transactions to {output_path}")

def fetch_all_transactions_batched(entity_type: str = "transaction", max_pages: Optional[int] = None):
    """
    Fetch all transactions from DynamoDB using batched approach
    """
    global MAX_PAGES
    if max_pages is not None:
        MAX_PAGES = max_pages
    
    print(f"Starting batched DynamoDB fetch...")
    print(f"Batch size: {BATCH_SIZE} pages")
    print(f"Max pages: {MAX_PAGES if MAX_PAGES else 'No limit (fetch all)'}")
    
    output_path = "backend/csv_results/all_transactions.parquet"
    total_pages_fetched = 0
    total_transactions = 0
    batch_number = 1
    last_evaluated_key = None
    
    while True:
        # Check if we've reached the global limit
        if MAX_PAGES and total_pages_fetched >= MAX_PAGES:
            print(f"Reached global max pages limit ({MAX_PAGES}). Stopping.")
            break
        
        # Calculate how many pages to fetch in this batch
        remaining_pages = MAX_PAGES - total_pages_fetched if MAX_PAGES else BATCH_SIZE
        pages_to_fetch = min(BATCH_SIZE, remaining_pages)
        
        print(f"\n=== BATCH {batch_number} ===")
        print(f"Fetching {pages_to_fetch} pages starting from page {total_pages_fetched + 1}")
        
        # Fetch the batch
        transactions, new_evaluated_key, pages_fetched = fetch_transactions_batch(
            start_page=total_pages_fetched,
            max_pages_in_batch=pages_to_fetch,
            last_evaluated_key=last_evaluated_key
        )
        
        if not transactions:
            print("No transactions fetched in this batch. Stopping.")
            break
        
        # Append to parquet file
        append_transactions_to_parquet(transactions, output_path)
        
        # Update totals
        total_pages_fetched += pages_fetched
        total_transactions += len(transactions)
        last_evaluated_key = new_evaluated_key
        
        print(f"Batch {batch_number} completed: {pages_fetched} pages, {len(transactions)} transactions")
        print(f"Running totals: {total_pages_fetched} pages, {total_transactions} transactions")
        
        # Check if we should continue
        if not new_evaluated_key:
            print("No more data available. Fetching completed!")
            break
        
        if MAX_PAGES and total_pages_fetched >= MAX_PAGES:
            print(f"Reached max pages limit ({MAX_PAGES}). Fetching completed!")
            break
        
        batch_number += 1
        
        # Small delay between batches to be respectful to the API
        time.sleep(BATCH_DELAY)
    
    print(f"\n=== FETCHING COMPLETED ===")
    print(f"Total batches: {batch_number}")
    print(f"Total pages: {total_pages_fetched}")
    print(f"Total transactions: {total_transactions}")
    print(f"Output file: {output_path}")
    
    return total_transactions

def save_transactions_to_files(transactions: list, output_dir: str = "backend/csv_results"):
    """
    Save transactions to both CSV and Parquet files (for compatibility with existing code)
    """
    # Create output directory if it doesn't exist
    os.makedirs(output_dir, exist_ok=True)
    
    if not transactions:
        print("No transactions to save")
        return
    
    # Convert to DataFrame
    df = pd.DataFrame(transactions)
    
    # Save as Parquet
    parquet_path = os.path.join(output_dir, "all_transactions.parquet")
    df.to_parquet(parquet_path, index=False)
    print(f"Saved {len(transactions)} transactions to {parquet_path}")

def main():
    """
    Main function to fetch and save all transactions using batched approach
    """
    print("Fetching all transactions from DynamoDB using batched approach...")
    total_transactions = fetch_all_transactions_batched(max_pages=MAX_PAGES)
    
    if total_transactions > 0:
        print(f"Done! Total transactions fetched: {total_transactions}")
    else:
        print("No transactions fetched")

if __name__ == "__main__":
    main()
