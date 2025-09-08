"""
Aggregate per-merchant impact metrics across all files in
`public/data/overall_impact_stats` and output a single CSV with:
- name
- pct_new_or_reactivated (percentage of total users)
- avg_amount_before
- avg_amount_after
- median_amount_before (per-user median, as in test_diecast_impact.py)
- median_amount_after (per-user median, as in test_diecast_impact.py)
- avg_freq_before_per_week (as in test_freq_impact.py)
- avg_freq_after_per_week (as in test_freq_impact.py)

Only this file is modified as requested.
"""

import csv
import os
from statistics import median
from typing import Dict, List, Tuple, Optional

from merchant_config import MERCHANT_CONFIG, get_csv_prefix


OVERALL_DIR = "public/data/overall_impact_stats"
CLEANED_USER_STATS_DIR = "backend/csv_results/cleaned_user_stats_csvs"
OUTPUT_DIR = "public/data/test_csvs"
OUTPUT_FILE = os.path.join(OUTPUT_DIR, "all_impact_by_merchants.csv")


def parse_float(value: Optional[str]) -> Optional[float]:
    if value is None:
        return None
    s = str(value).strip()
    if s == "" or s.lower() == "nan":
        return None
    try:
        return float(s)
    except Exception:
        return None


def collect_amount_medians(csv_path: str) -> Tuple[float, float]:
    """
    Compute per-user medians for avg_amount_before and avg_amount_after
    mirroring backend/test_diecast_impact.py logic:
      - only first valid occurrence per userId
      - absolute values
      - exclude non-numeric and <= 0 values
    Returns (median_before, median_after) or (0.0, 0.0) if not available.
    """
    if not os.path.exists(csv_path):
        return (0.0, 0.0)

    before_values: List[float] = []
    after_values: List[float] = []
    seen_users = set()

    with open(csv_path, newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            user_id = row.get("userId")
            if not user_id or user_id in seen_users:
                continue

            b = (row.get("avg_amount_before") or "").strip()
            a = (row.get("avg_amount_after") or "").strip()

            try:
                if b:
                    bf = abs(float(b))
                    if bf > 0:
                        before_values.append(bf)
            except ValueError:
                pass

            try:
                if a:
                    af = abs(float(a))
                    if af > 0:
                        after_values.append(af)
            except ValueError:
                pass

            seen_users.add(user_id)

    before_median = median(before_values) if before_values else 0.0
    after_median = median(after_values) if after_values else 0.0
    return (before_median, after_median)


def collect_freq_averages(csv_path: str) -> Tuple[float, float]:
    """
    Compute per-merchant frequency averages (before/after) mirroring
    backend/test_freq_impact.py logic:
      - include only first valid (before, after) pair per userId
      - exclude if either value is missing
      - exclude if both values are 0
    Returns (avg_before, avg_after) or (0.0, 0.0) if not available.
    """
    if not os.path.exists(csv_path):
        return (0.0, 0.0)

    pairs: List[Tuple[float, float]] = []
    seen_users = set()

    with open(csv_path, newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            user_id = row.get("userId")
            if not user_id or user_id in seen_users:
                continue

            before = parse_float(row.get("avg_freq_before_per_week"))
            after = parse_float(row.get("avg_freq_after_per_week"))

            if before is None or after is None:
                continue
            if before == 0 and after == 0:
                continue

            pairs.append((before, after))
            seen_users.add(user_id)

    n = len(pairs)
    if n == 0:
        return (0.0, 0.0)
    sum_before = sum(b for b, _ in pairs)
    sum_after = sum(a for _, a in pairs)
    return (sum_before / n, sum_after / n)


def format_num(x: Optional[float], decimals: int = 3) -> str:
    if x is None:
        return ""
    return f"{x:.{decimals}f}"


def main():
    # Build reverse map from prefix -> merchant name
    prefix_to_name: Dict[str, str] = {}
    for merchant_name in MERCHANT_CONFIG.keys():
        prefix_to_name[get_csv_prefix(merchant_name)] = merchant_name

    os.makedirs(OUTPUT_DIR, exist_ok=True)

    rows: List[Dict[str, str]] = []

    for filename in sorted(os.listdir(OVERALL_DIR)):
        if not filename.endswith("_overall_impact_stats.csv"):
            continue

        prefix = filename[: -len("_overall_impact_stats.csv")]
        overall_path = os.path.join(OVERALL_DIR, filename)

        # Read the single overall row
        with open(overall_path, newline="") as f:
            reader = csv.DictReader(f)
            row = next(reader, None)
            if row is None:
                continue

            total_users = int(float(row.get("total_users", 0) or 0))
            new_users = int(float(row.get("new_users_count", 0) or 0))
            reactivated_users = int(float(row.get("reactivated_users_count", 0) or 0))

            pct_new_or_reactivated = (
                ((new_users + reactivated_users) / total_users) * 100.0 if total_users > 0 else 0.0
            )

            avg_amount_before = parse_float(row.get("avg_amount_before")) or 0.0
            avg_amount_after = parse_float(row.get("avg_amount_after")) or 0.0

        # Compute medians and avg freqs from cleaned_user_stats
        cleaned_path = os.path.join(CLEANED_USER_STATS_DIR, f"{prefix}_cleaned_user_stats.csv")
        med_before, med_after = collect_amount_medians(cleaned_path)
        freq_before, freq_after = collect_freq_averages(cleaned_path)

        # Determine display name
        name = prefix_to_name.get(prefix)
        if not name:
            # Fallback: prettify from prefix
            name = prefix.replace("_", " ").title()

        rows.append({
            "name": name,
            "pct_new_or_reactivated": format_num(pct_new_or_reactivated, 2),
            "avg_amount_before": format_num(avg_amount_before, 2),
            "avg_amount_after": format_num(avg_amount_after, 2),
            "median_amount_before": format_num(med_before, 2),
            "median_amount_after": format_num(med_after, 2),
            "avg_freq_before_per_week": format_num(freq_before, 3),
            "avg_freq_after_per_week": format_num(freq_after, 3),
        })

    # Write output CSV
    fieldnames = [
        "name",
        "pct_new_or_reactivated",
        "avg_amount_before",
        "avg_amount_after",
        "median_amount_before",
        "median_amount_after",
        "avg_freq_before_per_week",
        "avg_freq_after_per_week",
    ]

    with open(OUTPUT_FILE, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for r in rows:
            writer.writerow(r)

    print(f"Wrote {OUTPUT_FILE} ({len(rows)} rows)")


if __name__ == "__main__":
    main()

