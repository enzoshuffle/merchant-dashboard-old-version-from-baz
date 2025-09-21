#!/usr/bin/env python3
"""
Configuration file for user classification thresholds.
Defines yearly transaction thresholds per venue type for categorizing users as new, existing, or reactivated.
"""

# Yearly transaction thresholds per venue type
YEARLY_THRESHOLD_CAFE = 26
YEARLY_THRESHOLD_BAR = 26
YEARLY_THRESHOLD_RESTAURANT = 10
YEARLY_THRESHOLD_ACTIVITY = 10

# Default threshold for unknown venue types
YEARLY_THRESHOLD_DEFAULT = 26

def get_yearly_threshold(venue_type):
    """
    Get the yearly transaction threshold for a given venue type.
    
    Args:
        venue_type (str): The venue type (e.g., 'cafe', 'bar', 'restaurant', 'activity')
    
    Returns:
        int: The yearly threshold for the venue type
    """
    if not venue_type:
        return YEARLY_THRESHOLD_DEFAULT
    
    venue_type_lower = venue_type.lower()
    
    if 'cafe' in venue_type_lower:
        return YEARLY_THRESHOLD_CAFE
    elif 'bar' in venue_type_lower:
        return YEARLY_THRESHOLD_BAR
    elif 'restaurant' in venue_type_lower:
        return YEARLY_THRESHOLD_RESTAURANT
    elif 'activity' in venue_type_lower:
        return YEARLY_THRESHOLD_ACTIVITY
    else:
        return YEARLY_THRESHOLD_DEFAULT

def calculate_prorated_threshold(yearly_threshold, txn_history_length_days):
    """
    Calculate the prorated threshold based on transaction history length.
    
    Args:
        yearly_threshold (int): The yearly threshold for the venue type
        txn_history_length_days (int): The length of transaction history in days (max 365)
    
    Returns:
        int: The prorated threshold
    """
    if txn_history_length_days <= 0:
        return 0
    
    # Prorate based on the actual history length vs 365 days
    prorated = (yearly_threshold * txn_history_length_days) / 365
    return max(1, round(prorated))  # Ensure at least 1 transaction threshold
