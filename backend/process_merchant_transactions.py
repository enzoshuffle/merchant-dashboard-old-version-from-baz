import pandas as pd
import os
import re
from merchant_config import MERCHANT_CONFIG, get_merchant_descriptors, get_csv_prefix, is_globally_excluded_transaction

def load_transactions(file_path: str = "backend/csv_results/all_transactions.parquet"):
    """
    Load transactions from CSV or Parquet file
    """
    if file_path.endswith('.csv'):
        return pd.read_csv(file_path)
    elif file_path.endswith('.parquet'):
        return pd.read_parquet(file_path)
    else:
        raise ValueError("File must be CSV or Parquet")

def match_transaction_to_merchant(transaction_info: str, merchant_config: dict) -> bool:
    """
    Check if a transaction matches a merchant's descriptors using the new three-list structure
    """
    # First check if transaction should be globally excluded
    if is_globally_excluded_transaction(transaction_info):
        return False
    
    if pd.isna(transaction_info) or transaction_info == "":
        return False
    
    # Clean and normalize the transaction info by removing extra spaces
    # This handles cases like " Maray       Liverpool" -> "Maray Liverpool"
    transaction_info_cleaned = ' '.join(transaction_info.split())
    transaction_info_lower = transaction_info_cleaned.lower()
    
    # Get the three descriptor lists
    partial_descriptors = merchant_config.get("descriptors_partial", [])
    exact_descriptors = merchant_config.get("descriptors_exact", [])
    exclude_descriptors = merchant_config.get("descriptors_exclude", [])
    
    # First check exclusion descriptors - if any match, exclude this transaction
    for exclude_descriptor in exclude_descriptors:
        exclude_descriptor_lower = exclude_descriptor.lower()
        if exclude_descriptor_lower in transaction_info_lower:
            return False
    
    # Check exact descriptors - must match exactly (case insensitive)
    for exact_descriptor in exact_descriptors:
        exact_descriptor_lower = exact_descriptor.lower()
        if exact_descriptor_lower == transaction_info_lower:
            return True
    
    # Check partial descriptors - must be contained within the transaction info
    for partial_descriptor in partial_descriptors:
        partial_descriptor_lower = partial_descriptor.lower()
        if partial_descriptor_lower in transaction_info_lower:
            return True
    
    return False

def create_merchant_csvs(transactions_df: pd.DataFrame, output_dir: str = "backend/csv_results/dynamodb_merchant_csvs"):
    """
    Create separate CSV files for each merchant based on their descriptors
    """
    # Create output directory if it doesn't exist
    os.makedirs(output_dir, exist_ok=True)
    
    # Track statistics
    merchant_stats = {}
    
    for merchant_name in MERCHANT_CONFIG.keys():
        print(f"Processing {merchant_name}...")
        
        # Get merchant config
        merchant_config = MERCHANT_CONFIG[merchant_name]
        
        # Filter transactions for this merchant
        merchant_transactions = transactions_df[
            transactions_df['transactionInformation'].apply(
                lambda x: match_transaction_to_merchant(x, merchant_config)
            )
        ].copy()
        
        # Save to CSV
        csv_prefix = get_csv_prefix(merchant_name)
        output_csv = os.path.join(output_dir, f"{csv_prefix}_dynamodb_results.csv")
        merchant_transactions.to_csv(output_csv, index=False)
        
        # Store statistics
        merchant_stats[merchant_name] = len(merchant_transactions)
        print(f"  Found {len(merchant_transactions)} transactions for {merchant_name}")
    
    return merchant_stats

def main():
    """
    Main function to process stored transactions into merchant-specific CSV files
    """
    # Try to load from Parquet first, then CSV as fallback
    parquet_path = "backend/csv_results/all_transactions.parquet"
    csv_path = "backend/csv_results/all_transactions.csv"
    
    if os.path.exists(parquet_path):
        print(f"Loading transactions from {parquet_path}")
        transactions_df = load_transactions(parquet_path)
    elif os.path.exists(csv_path):
        print(f"Loading transactions from {csv_path}")
        transactions_df = load_transactions(csv_path)
    else:
        print("No transaction files found. Please run fetch_dynamodb_data.py first.")
        return
    
    print(f"Loaded {len(transactions_df)} transactions")
    
    # Create merchant CSV files
    print("Creating merchant-specific CSV files...")
    merchant_stats = create_merchant_csvs(transactions_df)
    
    # Print summary
    print("\nSummary:")
    total_transactions = sum(merchant_stats.values())
    for merchant_name, count in merchant_stats.items():
        csv_prefix = get_csv_prefix(merchant_name)
        print(f"  {merchant_name}: {count} transactions -> {csv_prefix}_dynamodb_results.csv")
    
    print(f"\nTotal transactions processed: {total_transactions}")

if __name__ == "__main__":
    main() 