import subprocess
import sys

def run_script(script):
    print(f"\n=== Running {script} ===")
    result = subprocess.run([sys.executable, script])
    if result.returncode != 0:
        print(f"Error running {script}. Exiting.")
        sys.exit(result.returncode)

if __name__ == "__main__":
    scripts = [
    "backend/cleaned_tnx.py",
    # "backend/dynamodb_to_csv.py",  # COMMENTED OUT - using batched version instead
    "backend/dynamodb_to_csv_batched.py",  # NEW: Batched DynamoDB fetcher with merchant CSV creation
    "backend/calculate_user_first_transaction.py",  # NEW: Calculate first DynamoDB transaction per user
    "backend/join_tnx_with_users.py",
    "backend/user_stats_calc.py",
    "backend/join_user_stats_to_cleaned_tnx.py",
    #"backend/user_stats_calc_with_first_txn.py",  # MODIFIED: User stats with first transaction data
    #"backend/join_user_stats_to_cleaned_tnx_with_first_txn.py",  # MODIFIED: Join with first transaction data
    "backend/impact_stats.py",
    "backend/calculate_group_totals.py",
    "backend/verify_weekly_monthly_totals.py"
]
    for script in scripts:
        run_script(script)
    print("\nAll scripts completed successfully.") 