# User Recommendation System

This folder contains the user recommendation system that generates personalized venue recommendations based on transaction history and covisitation patterns.

## 📁 Files Overview

### **Input Data:**
- `user_merchant_transactions.csv` - All user transactions (76K+ rows)
- `user_last_transaction.csv` - Users with transactions 1-4 months ago
- `covisitation_matrix.csv` - Venue association patterns based on visit frequency

### **Configuration:**
- `hit_list.csv` - Priority merchants to recommend (ordered by priority)
- `merchant_images.csv` - Mapping of merchants to image URLs for mail merge

### **Core Algorithm:**
- `recommendation_algorithm.py` - Main recommendation engine

### **Output:**
- `recommendations_table.csv` - Individual user recommendations
- `recommendations_summary.csv` - Summary statistics by merchant

## 🎯 Recommendation Logic

1. **Hit List Check**: First check if user has visited priority merchants (starting with "Pot Kettle Black")
2. **Covisitation Analysis**: If user has visited hit list, find most popular venue associated with their last transaction
3. **Fallback**: If user has visited all associated venues, recommend top priority hit list item

## 🚀 Usage

```bash
# Run the recommendation system
python recommendation_algorithm.py
```

## 📊 Output Format

### **recommendations_table.csv**
```csv
userID,email,name,last_transaction,recommendation
user123,user@example.com,John Doe,Arts Bar,Pot Kettle Black
```

### **recommendations_summary.csv**
```csv
merchant,user_count,percentage
Pot Kettle Black,150,25.5
Arts Bar,120,20.4
```

## 🔧 Configuration

### **Adding to Hit List**
Edit `hit_list.csv` to add more priority merchants:
```csv
Primary merchant,Priority order
Pot Kettle Black,1
New Priority Venue,2
```

### **Merchant Name Mapping**
If merchant names differ between datasets, update the mapping logic in `recommendation_algorithm.py`.

## 📈 Mail Merge Integration

The `recommendations_table.csv` can be combined with `merchant_images.csv` for mail merge campaigns:

```python
# Example mail merge integration
recommendations = pd.read_csv('recommendations_table.csv')
images = pd.read_csv('merchant_images.csv')
merged = recommendations.merge(images, left_on='recommendation', right_on='merchant')
```

## 🎨 Customization

- **Hit List Priority**: Modify `hit_list.csv` to change recommendation priorities
- **Covisitation Logic**: Adjust the algorithm in `get_covisitation_recommendations()`
- **Fallback Behavior**: Customize what happens when no recommendations are found
- **Image Mapping**: Update `merchant_images.csv` with actual image URLs




