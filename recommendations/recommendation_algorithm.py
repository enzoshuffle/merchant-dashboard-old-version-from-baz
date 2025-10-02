#!/usr/bin/env python3
"""
User Recommendation System

This script generates personalized venue recommendations based on:
1. User's last transaction venue
2. Hit list of priority merchants
3. Covisitation patterns from transaction data

Outputs:
- recommendations_table.csv: Individual user recommendations
- recommendations_summary.csv: Summary statistics
"""

import pandas as pd
import csv
from collections import defaultdict, Counter
import os
import json

def load_merchant_mapping():
    """Load merchant name mapping from JSON file"""
    try:
        with open('merchant_name_mapping.json', 'r') as f:
            data = json.load(f)
            return data['merchant_name_mapping']
    except FileNotFoundError:
        print("Warning: merchant_name_mapping.json not found. Using original merchant names.")
        return {}
    except Exception as e:
        print(f"Error loading merchant mapping: {e}")
        return {}

def test_recommendation_logic():
    """Test the recommendation algorithm with sample data"""
    print("🧪 Testing recommendation logic...")
    
    # Create test data
    test_user_transactions = pd.DataFrame({
        'userID': ['user1', 'user1', 'user2', 'user2', 'user2', 'user3', 'user3', 'user3', 'user3', 'user3'],
        'merchant': ['Arts Bar', 'Bundobust', 'Arts Bar', 'Pot Kettle Black', 'Bundobust', 'Arts Bar', 'Pot Kettle Black', 'Bundobust', 'Lost Cat', 'Wolf At The Door'],
        'transaction_count': [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    })
    
    test_user_last_transactions = pd.DataFrame({
        'userID': ['user1', 'user2', 'user3'],
        'email': ['user1@test.com', 'user2@test.com', 'user3@test.com'],
        'name': ['Test User 1', 'Test User 2', 'Test User 3'],
        'last_transaction': ['Arts Bar', 'Arts Bar', 'Arts Bar']
    })
    
    test_covisitation_matrix = pd.DataFrame({
        'Primary merchant': ['Arts Bar', 'Arts Bar', 'Arts Bar', 'Arts Bar'],
        'Visited merchant': ['Pot Kettle Black', 'Bundobust', 'Lost Cat', 'Wolf At The Door'],
        'Visit count': [100, 80, 60, 40]
    })
    
    test_hit_list = pd.DataFrame({
        'Primary merchant': ['Pot Kettle Black'],
        'Priority order': [1]
    })
    
    # Test the logic
    user_venues = create_user_venue_history(test_user_transactions)
    hit_list_ordered = test_hit_list.sort_values('Priority order')['Primary merchant'].tolist()
    
    # Test cases
    test_cases = [
        {
            'user_id': 'user1',
            'expected': 'Pot Kettle Black',  # Hasn't visited hit list
            'description': 'User who hasn\'t visited hit list should get hit list recommendation'
        },
        {
            'user_id': 'user2', 
            'expected': 'Lost Cat',  # Has visited hit list, should get covisitation recommendation
            'description': 'User who has visited hit list should get covisitation recommendation'
        },
        {
            'user_id': 'user3',
            'expected': 'Pot Kettle Black',  # Has visited all covisitation venues, fallback to hit list
            'description': 'User who has visited all venues should get fallback recommendation'
        }
    ]
    
    # Run tests
    all_passed = True
    for test_case in test_cases:
        user_id = test_case['user_id']
        expected = test_case['expected']
        description = test_case['description']
        
        # Get user's last transaction
        user_row = test_user_last_transactions[test_user_last_transactions['userID'] == user_id].iloc[0]
        last_transaction = user_row['last_transaction']
        
        # Apply recommendation logic
        recommendation = None
        
        # Check hit list
        for hit_merchant in hit_list_ordered:
            if hit_merchant not in user_venues[user_id]:
                recommendation = hit_merchant
                break
        
        # Check covisitation if hit list visited
        if recommendation is None:
            recommendation = get_covisitation_recommendations(
                last_transaction, test_covisitation_matrix, user_venues, user_id
            )
        
        # Fallback
        if recommendation is None:
            recommendation = hit_list_ordered[0] if hit_list_ordered else "No recommendation"
        
        # Check result
        if recommendation == expected:
            print(f"  ✅ {description}: {user_id} → {recommendation}")
        else:
            print(f"  ❌ {description}: {user_id} → {recommendation} (expected {expected})")
            all_passed = False
    
    if all_passed:
        print("  🎉 All tests passed!")
    else:
        print("  ⚠️  Some tests failed!")
    
    return all_passed

def load_data():
    """Load all required data files"""
    print("Loading data files...")
    
    # Load user transactions
    user_transactions = pd.read_csv('user_merchant_transactions.csv')
    print(f"Loaded {len(user_transactions)} user transactions")
    
    # Load user last transactions
    user_last_transactions = pd.read_csv('user_last_transactions.csv')
    print(f"Loaded {len(user_last_transactions)} users with recent transactions")
    
    # Load covisitation matrix
    covisitation_matrix = pd.read_csv('covisitation_matrix.csv')
    print(f"Loaded {len(covisitation_matrix)} covisitation patterns")
    
    # Load hit list
    hit_list = pd.read_csv('hit_list.csv')
    print(f"Loaded {len(hit_list)} hit list merchants")
    
    return user_transactions, user_last_transactions, covisitation_matrix, hit_list

def create_user_venue_history(user_transactions):
    """Create a lookup of which venues each user has visited"""
    user_venues = defaultdict(set)
    merchant_mapping = load_merchant_mapping()
    
    for _, row in user_transactions.iterrows():
        user_id = row['userID']
        merchant = row['merchant']
        
        # Map transaction merchant name to standardized format
        standardized_merchant = merchant_mapping.get(merchant, merchant)
        user_venues[user_id].add(standardized_merchant)
    
    print(f"Created venue history for {len(user_venues)} users")
    return user_venues

def get_covisitation_recommendations(primary_merchant, covisitation_matrix, user_venues, user_id):
    """Get recommendations based on covisitation patterns"""
    # Get venues associated with primary merchant, ordered by popularity
    associated_venues = covisitation_matrix[
        covisitation_matrix['Primary merchant'] == primary_merchant
    ].sort_values('Visit count', ascending=False)
    
    # Find first venue user hasn't visited (excluding Pollen Bakery)
    for _, row in associated_venues.iterrows():
        venue = row['Visited merchant']
        if venue not in user_venues[user_id] and venue != 'Pollen Bakery':
            return venue
    
    return None  # User has visited all associated venues

def generate_recommendations():
    """Main recommendation algorithm"""
    print("\nGenerating recommendations...")
    
    # Load data
    user_transactions, user_last_transactions, covisitation_matrix, hit_list = load_data()
    
    # Create user venue history
    user_venues = create_user_venue_history(user_transactions)
    
    recommendations = []
    recommendation_counts = Counter()
    
    for _, user_row in user_last_transactions.iterrows():
        user_id = user_row['User ID']
        user_email = user_row['User email']
        user_name = user_row['User name']
        last_transaction = user_row['Most recent merchant name']
        city_id = user_row['City ID']
        
        recommendation = None
        
        # Step 1: Check city-specific hit list (in priority order)
        city_hit_list = hit_list[hit_list['City ID'] == city_id].sort_values('Priority order')
        for _, hit_row in city_hit_list.iterrows():
            hit_merchant = hit_row['Merchant']
            if hit_merchant not in user_venues[user_id] and hit_merchant != 'Pollen Bakery':
                recommendation = hit_merchant
                break
        
        # Step 2: If user has visited all hit list items, check covisitation
        if recommendation is None:
            recommendation = get_covisitation_recommendations(
                last_transaction, covisitation_matrix, user_venues, user_id
            )
        
        # Step 3: If still no recommendation, recommend first city hit list item
        if recommendation is None:
            if not city_hit_list.empty:
                first_hit = city_hit_list.iloc[0]['Merchant']
                if first_hit != 'Pollen Bakery':
                    recommendation = first_hit
                else:
                    recommendation = "No recommendation"
            else:
                recommendation = "No recommendation"
        
        # Store recommendation
        recommendations.append({
            'userID': user_id,
            'email': user_email,
            'name': user_name,
            'last_transaction': last_transaction,
            'recommendation': recommendation
        })
        
        recommendation_counts[recommendation] += 1
    
    return recommendations, recommendation_counts

def save_results(recommendations, recommendation_counts):
    """Save recommendations and summary to CSV files"""
    print("\nSaving results...")
    
    # Save individual recommendations
    recommendations_df = pd.DataFrame(recommendations)
    recommendations_df.to_csv('recommendations_table.csv', index=False)
    print(f"Saved {len(recommendations)} recommendations to recommendations_table.csv")
    
    # Save summary
    summary_data = []
    for merchant, count in recommendation_counts.most_common():
        summary_data.append({
            'merchant': merchant,
            'user_count': count,
            'percentage': round(count / len(recommendations) * 100, 2)
        })
    
    summary_df = pd.DataFrame(summary_data)
    summary_df.to_csv('recommendations_summary.csv', index=False)
    print(f"Saved summary to recommendations_summary.csv")
    
    # Print summary
    print(f"\nRecommendation Summary:")
    print(f"Total users: {len(recommendations)}")
    print(f"Top recommendations:")
    for i, (merchant, count) in enumerate(recommendation_counts.most_common(10)):
        percentage = count / len(recommendations) * 100
        print(f"  {i+1}. {merchant}: {count} users ({percentage:.1f}%)")

def main():
    """Main execution function"""
    print("🎯 User Recommendation System")
    print("=" * 40)
    
    # Run tests first
    print("\n🧪 Running algorithm tests...")
    test_passed = test_recommendation_logic()
    
    if not test_passed:
        print("\n❌ Tests failed! Please fix the algorithm before proceeding.")
        return
    
    print("\n" + "=" * 40)
    
    # Check if required files exist
    required_files = [
        'user_merchant_transactions.csv',
        'user_last_transactions.csv', 
        'covisitation_matrix.csv',
        'hit_list.csv'
    ]
    
    missing_files = [f for f in required_files if not os.path.exists(f)]
    if missing_files:
        print(f"❌ Missing required files: {missing_files}")
        return
    
    try:
        # Generate recommendations
        recommendations, recommendation_counts = generate_recommendations()
        
        # Save results
        save_results(recommendations, recommendation_counts)
        
        print(f"\n✅ Recommendation system completed successfully!")
        
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    main()
