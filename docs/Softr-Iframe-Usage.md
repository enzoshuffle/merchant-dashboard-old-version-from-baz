# Softr Iframe Usage Guide

## Quick Start

### 1. Copy This Code into Softr Custom Code Block:

```html
<div style="width: 100%; height: 400px; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
  <iframe 
    src="https://merchant-link-dashboard-view-09e7ed.vercel.app/iframe/loan-balance/auto"
    style="width: 100%; height: 100%; border: none;"
    title="Merchant Loan Balance"
    allow="fullscreen">
  </iframe>
</div>
```

### 2. URL is Ready:
- **Production URL**: `https://merchant-link-dashboard-view-09e7ed.vercel.app`
- **Local testing**: `http://localhost:8080` (if needed)

### 3. Customize Height:
- Change `height: 400px` to fit your layout
- The iframe will automatically adapt to the width

## How It Works

1. **Company Detection**: Iframe automatically detects your company name from Softr
2. **Merchant Lookup**: Finds matching merchant data in the dashboard
3. **Data Display**: Shows loan balance chart and remaining reward meals
4. **Responsive**: Adapts to container size automatically

## Testing in Softr

### **Step 1: Add Custom Code Block**
- In Softr, add a "Custom Code" block to your page
- Paste the HTML code above

### **Step 2: Dashboard URL is Ready**
- **Production**: `https://merchant-link-dashboard-view-09e7ed.vercel.app`
- **Development**: `http://localhost:8080` (if needed)

### **Step 3: Test**
- The iframe should load and show your merchant data
- If you see "No data available for your company", check:
  - Company name in Softr matches merchant_links.csv
  - Dashboard is accessible from Softr

## Troubleshooting

### **Iframe Doesn't Load:**
- Check the dashboard URL is correct
- Verify the dashboard is accessible from Softr
- Check browser console for errors

### **"No Data Available" Error:**
- Company name in Softr doesn't match merchant_links.csv
- Check the "Airtable Name" column in the CSV
- Ensure exact spelling matches

### **Wrong Merchant Data:**
- Multiple merchants might map to same company
- The iframe will show a selection interface
- Choose the correct merchant from the list

## Example URLs

### **Loan Balance (Auto-detect company):**
```
https://merchant-link-dashboard-view-09e7ed.vercel.app/iframe/loan-balance/auto
```

### **Loan Balance (Specific merchant):**
```
https://merchant-link-dashboard-view-09e7ed.vercel.app/iframe/loan-balance/VGZAU
```

### **Local Development:**
```
http://localhost:8080/iframe/loan-balance/auto
```

## Next Steps

Once this basic iframe works:
1. **Test responsive behavior** by resizing Softr layout
2. **Add more components** (loan impact, monthly stats)
3. **Customize styling** to match your Softr design
4. **Add JWT authentication** for enhanced security
