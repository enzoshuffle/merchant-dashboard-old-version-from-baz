import csv
import os
from statistics import median
from typing import List, Tuple, Dict

from merchant_config import MERCHANT_CONFIG, GROUP_CONFIG, get_csv_prefix, get_group_merchants


def parse_float(value: str):
    if value is None:
        return None
    s = str(value).strip()
    if s == "" or s.lower() == "nan":
        return None
    try:
        return float(s)
    except Exception:
        return None


def collect_user_freqs(csv_path: str) -> List[Tuple[float, float]]:
    """
    Read a cleaned_user_stats CSV and return a list of (before, after) frequency pairs
    for unique users in that merchant file, applying filters:
      - exclude if either value is missing
      - exclude if both values are 0
      - ONLY include existing and reactivated users (exclude new users)
    Only the first valid occurrence per userId is included.
    """
    pairs: List[Tuple[float, float]] = []
    if not os.path.exists(csv_path):
        return pairs

    seen_users = set()
    with open(csv_path, newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            user_id = row.get("userId")
            user_type = row.get("user_type")
            if not user_id or user_id in seen_users:
                continue
            
            # Only include existing and reactivated users
            if user_type not in ['existing', 'reactivated']:
                continue

            before = parse_float(row.get("avg_freq_before_per_week"))
            after = parse_float(row.get("avg_freq_after_per_week"))

            if before is None or after is None:
                continue
            if before == 0 and after == 0:
                continue

            pairs.append((before, after))
            seen_users.add(user_id)

    return pairs


def collect_user_medians(csv_path: str) -> Tuple[float, float]:
    """
    Read a cleaned_user_stats CSV and return median order values (before, after)
    for unique users in that merchant file, applying filters:
      - exclude if value is missing or 0
      - ONLY include existing and reactivated users (exclude new users)
    Only the first valid occurrence per userId is included.
    """
    before_values = []
    after_values = []
    if not os.path.exists(csv_path):
        return (0.0, 0.0)

    seen_users = set()
    with open(csv_path, newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            user_id = row.get("userId")
            user_type = row.get("user_type")
            if not user_id or user_id in seen_users:
                continue
            
            # Only include existing and reactivated users
            if user_type not in ['existing', 'reactivated']:
                continue

            # Parse per-user average spend before/after (computed by pipeline)
            before_str = (row.get('avg_amount_before') or '').strip()
            after_str = (row.get('avg_amount_after') or '').strip()

            try:
                if before_str:
                    before_val = abs(float(before_str))
                    if before_val > 0:
                        before_values.append(before_val)
            except ValueError:
                pass

            try:
                if after_str:
                    after_val = abs(float(after_str))
                    if after_val > 0:
                        after_values.append(after_val)
            except ValueError:
                pass

            seen_users.add(user_id)

    before_median = median(before_values) if before_values else 0.0
    after_median = median(after_values) if after_values else 0.0
    
    return (before_median, after_median)


def collect_user_median_freqs(csv_path: str) -> Tuple[float, float]:
    """
    Read a cleaned_user_stats CSV and return median frequency values (before, after)
    for unique users in that merchant file, applying filters:
      - exclude if value is missing or 0
      - ONLY include existing and reactivated users (exclude new users)
    Only the first valid occurrence per userId is included.
    """
    before_values = []
    after_values = []
    if not os.path.exists(csv_path):
        return (0.0, 0.0)

    seen_users = set()
    with open(csv_path, newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            user_id = row.get("userId")
            user_type = row.get("user_type")
            if not user_id or user_id in seen_users:
                continue
            
            # Only include existing and reactivated users
            if user_type not in ['existing', 'reactivated']:
                continue

            # Parse per-user frequency before/after
            before = parse_float(row.get("avg_freq_before_per_week"))
            after = parse_float(row.get("avg_freq_after_per_week"))

            if before is not None and before > 0:
                before_values.append(before)
            if after is not None and after > 0:
                after_values.append(after)

            seen_users.add(user_id)

    before_median = median(before_values) if before_values else 0.0
    after_median = median(after_values) if after_values else 0.0
    
    return (before_median, after_median)


def average_pairs(pairs: List[Tuple[float, float]]) -> Tuple[float, float, float, int]:
    """
    Compute averages of before and after and the change ratio (after/before) for a list of pairs.
    Returns (avg_before, avg_after, change_ratio, count).
    If avg_before == 0, change_ratio is None.
    """
    n = len(pairs)
    if n == 0:
        return (0.0, 0.0, None, 0)
    sum_before = sum(b for b, _ in pairs)
    sum_after = sum(a for _, a in pairs)
    avg_before = sum_before / n
    avg_after = sum_after / n
    change = (avg_after / avg_before) if avg_before != 0 else None
    return (avg_before, avg_after, change, n)


def format_num(x):
    if x is None:
        return ""
    # Round to 3 decimals for readability
    return f"{x:.3f}"


def main():
    input_dir = "backend/csv_results/cleaned_user_stats_csvs"
    output_dir = "public/data/test_csvs"
    os.makedirs(output_dir, exist_ok=True)

    # 1) Per-merchant aggregation
    merchant_rows: List[Dict[str, str]] = []

    for merchant_name in MERCHANT_CONFIG.keys():
        prefix = get_csv_prefix(merchant_name)
        csv_path = os.path.join(input_dir, f"{prefix}_cleaned_user_stats.csv")
        pairs = collect_user_freqs(csv_path)
        avg_before, avg_after, change, count = average_pairs(pairs)
        median_before, median_after = collect_user_medians(csv_path)
        median_freq_before, median_freq_after = collect_user_median_freqs(csv_path)
        
        # Calculate median frequency change ratio
        median_freq_change = (median_freq_after / median_freq_before) if median_freq_before > 0 else None
        
        # Calculate total value per month (frequency * 4 weeks * order value)
        total_value_before = median_freq_before * 4 * median_before if median_freq_before > 0 and median_before > 0 else 0.0
        total_value_after = median_freq_after * 4 * median_after if median_freq_after > 0 and median_after > 0 else 0.0
        
        # Calculate change in total value (after minus before)
        change_in_total_value = total_value_after - total_value_before
        
        merchant_rows.append({
            "name": merchant_name,
            "avg_freq_before_per_week": format_num(avg_before) if count > 0 else "",
            "avg_freq_after_per_week": format_num(avg_after) if count > 0 else "",
            "change_ratio": format_num(change) if change is not None else "",
            "median_order_before": format_num(median_before) if median_before > 0 else "",
            "median_order_after": format_num(median_after) if median_after > 0 else "",
            "median_freq_before_per_week": format_num(median_freq_before) if median_freq_before > 0 else "",
            "median_freq_after_per_week": format_num(median_freq_after) if median_freq_after > 0 else "",
            "median_freq_change_ratio": format_num(median_freq_change) if median_freq_change is not None else "",
            "total_value_before_per_month": format_num(total_value_before) if total_value_before > 0 else "",
            "total_value_after_per_month": format_num(total_value_after) if total_value_after > 0 else "",
            "change_in_total_value": format_num(change_in_total_value),
        })

    merchants_out = os.path.join(output_dir, "frequency_impact_by_merchants.csv")
    with open(merchants_out, "w", newline="") as f:
        fieldnames = [
            "name",
            "avg_freq_before_per_week",
            "avg_freq_after_per_week",
            "change_ratio",
            "median_order_before",
            "median_order_after",
            "median_freq_before_per_week",
            "median_freq_after_per_week",
            "median_freq_change_ratio",
            "total_value_before_per_month",
            "total_value_after_per_month",
            "change_in_total_value",
        ]
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in merchant_rows:
            writer.writerow(row)

    # 2) Per-group aggregation (pool all valid user pairs from merchants in group)
    group_rows: List[Dict[str, str]] = []
    for group_name, group_data in GROUP_CONFIG.items():
        merchants = group_data.get("merchants", [])

        group_pairs: List[Tuple[float, float]] = []
        group_median_before_values = []
        group_median_after_values = []
        group_median_freq_before_values = []
        group_median_freq_after_values = []
        total_users = 0
        for m in merchants:
            prefix = get_csv_prefix(m)
            csv_path = os.path.join(input_dir, f"{prefix}_cleaned_user_stats.csv")
            pairs = collect_user_freqs(csv_path)
            group_pairs.extend(pairs)
            total_users += len(pairs)
            
            # Collect median values for this merchant
            median_before, median_after = collect_user_medians(csv_path)
            if median_before > 0:
                group_median_before_values.append(median_before)
            if median_after > 0:
                group_median_after_values.append(median_after)
                
            # Collect median frequency values for this merchant
            median_freq_before, median_freq_after = collect_user_median_freqs(csv_path)
            if median_freq_before > 0:
                group_median_freq_before_values.append(median_freq_before)
            if median_freq_after > 0:
                group_median_freq_after_values.append(median_freq_after)

        avg_before, avg_after, change, count = average_pairs(group_pairs)
        
        # Calculate group medians
        group_median_before = median(group_median_before_values) if group_median_before_values else 0.0
        group_median_after = median(group_median_after_values) if group_median_after_values else 0.0
        group_median_freq_before = median(group_median_freq_before_values) if group_median_freq_before_values else 0.0
        group_median_freq_after = median(group_median_freq_after_values) if group_median_freq_after_values else 0.0
        
        # Calculate group median frequency change ratio
        group_median_freq_change = (group_median_freq_after / group_median_freq_before) if group_median_freq_before > 0 else None
        
        # Calculate group total value per month (frequency * 4 weeks * order value)
        group_total_value_before = group_median_freq_before * 4 * group_median_before if group_median_freq_before > 0 and group_median_before > 0 else 0.0
        group_total_value_after = group_median_freq_after * 4 * group_median_after if group_median_freq_after > 0 and group_median_after > 0 else 0.0
        
        # Calculate group change in total value (after minus before)
        group_change_in_total_value = group_total_value_after - group_total_value_before

        group_rows.append({
            "name": group_name,
            "avg_freq_before_per_week": format_num(avg_before) if count > 0 else "",
            "avg_freq_after_per_week": format_num(avg_after) if count > 0 else "",
            "change_ratio": format_num(change) if change is not None else "",
            "median_order_before": format_num(group_median_before) if group_median_before > 0 else "",
            "median_order_after": format_num(group_median_after) if group_median_after > 0 else "",
            "median_freq_before_per_week": format_num(group_median_freq_before) if group_median_freq_before > 0 else "",
            "median_freq_after_per_week": format_num(group_median_freq_after) if group_median_freq_after > 0 else "",
            "median_freq_change_ratio": format_num(group_median_freq_change) if group_median_freq_change is not None else "",
            "total_value_before_per_month": format_num(group_total_value_before) if group_total_value_before > 0 else "",
            "total_value_after_per_month": format_num(group_total_value_after) if group_total_value_after > 0 else "",
            "change_in_total_value": format_num(group_change_in_total_value),
        })

    groups_out = os.path.join(output_dir, "frequency_impact_by_groups.csv")
    with open(groups_out, "w", newline="") as f:
        fieldnames = [
            "name",
            "avg_freq_before_per_week",
            "avg_freq_after_per_week",
            "change_ratio",
            "median_order_before",
            "median_order_after",
            "median_freq_before_per_week",
            "median_freq_after_per_week",
            "median_freq_change_ratio",
            "total_value_before_per_month",
            "total_value_after_per_month",
            "change_in_total_value",
        ]
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in group_rows:
            writer.writerow(row)

    print(f"Wrote {merchants_out} and {groups_out}")


if __name__ == "__main__":
    main()
