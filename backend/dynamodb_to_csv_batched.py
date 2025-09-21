import os
from fetch_dynamodb_data_batched import fetch_all_transactions_batched
from process_merchant_transactions import create_merchant_csvs, load_transactions

# Set max pages to limit DynamoDB fetch (None = fetch all pages)
MAX_PAGES = None

def run_complete_pipeline():
    """
    Run the complete pipeline: fetch data from DynamoDB using batched approach and create merchant CSV files
    """
    parquet_path = "backend/csv_results/all_transactions.parquet"
    
    # Check if transaction files already exist
    if os.path.exists(parquet_path):
        print("Transaction files found. Skipping DynamoDB fetch and using existing data...")
        print("Step 1: Loading existing transaction data...")
        
        # Load the existing transactions
        transactions_df = load_transactions(parquet_path)
        print(f"Loaded {len(transactions_df)} transactions from {parquet_path}")
        
    else:
        print("No transaction files found. Fetching from DynamoDB using batched approach...")
        print("Step 1: Fetching transactions from DynamoDB...")
        
        # Use the batched fetcher
        total_transactions = fetch_all_transactions_batched(max_pages=MAX_PAGES)
        
        if total_transactions == 0:
            print("No transactions fetched. Exiting.")
            return
        
        print("Step 2: Loading fetched transaction data...")
        # Load the saved transactions
        if os.path.exists(parquet_path):
            transactions_df = load_transactions(parquet_path)
            print(f"Loaded {len(transactions_df)} transactions")
        else:
            print("Error: Parquet file not found after fetching")
            return
    
    print("Step 3: Creating merchant-specific CSV files...")
    merchant_stats = create_merchant_csvs(transactions_df)
    
    # Print summary
    print("\nSummary:")
    total_transactions = sum(merchant_stats.values())
    for merchant_name, count in merchant_stats.items():
        from merchant_config import get_csv_prefix
        csv_prefix = get_csv_prefix(merchant_name)
        print(f"  {merchant_name}: {count} transactions -> {csv_prefix}_dynamodb_results.csv")
    
    print(f"\nTotal transactions processed: {total_transactions}")

if __name__ == "__main__":
    run_complete_pipeline()
