import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Parse CSV content
 */
function parseCSV(csvContent) {
  const lines = csvContent.trim().split('\n');
  const headers = lines[0].split(',').map(h => h.trim());
  const rows = lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim());
    const row = {};
    headers.forEach((header, index) => {
      row[header] = values[index] || '';
    });
    return row;
  });
  return rows;
}

/**
 * Get all brand names from monthly_impact_stats directory
 */
function getBrandNames() {
  const monthlyStatsDir = path.join(__dirname, '../public/data/monthly_impact_stats');
  const files = fs.readdirSync(monthlyStatsDir);
  
  return files
    .filter(file => file.endsWith('_monthly_impact_stats_2025.csv'))
    .map(file => file.replace('_monthly_impact_stats_2025.csv', ''));
}

/**
 * Load monthly impact stats for a brand
 */
function loadMonthlyStats(brandName) {
  const filePath = path.join(__dirname, `../public/data/monthly_impact_stats/${brandName}_monthly_impact_stats_2025.csv`);
  
  if (!fs.existsSync(filePath)) {
    console.warn(`⚠️  Monthly stats file not found for ${brandName}`);
    return [];
  }
  
  const content = fs.readFileSync(filePath, 'utf8');
  return parseCSV(content);
}

/**
 * Load overall impact stats for a brand
 */
function loadOverallStats(brandName) {
  const filePath = path.join(__dirname, `../public/data/overall_impact_stats/${brandName}_overall_impact_stats.csv`);
  
  if (!fs.existsSync(filePath)) {
    console.warn(`⚠️  Overall stats file not found for ${brandName}`);
    return null;
  }
  
  const content = fs.readFileSync(filePath, 'utf8');
  const rows = parseCSV(content);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Calculate weighted customer percentages for a brand
 */
function calculateCustomerPercentages(monthlyData) {
  if (!monthlyData || monthlyData.length === 0) {
    return { newPercent: 0, existingPercent: 0, reactivatedPercent: 0 };
  }
  
  let totalNewUsers = 0;
  let totalExistingUsers = 0;
  let totalReactivatedUsers = 0;
  let totalUsers = 0;
  
  monthlyData.forEach(row => {
    const newUsers = Number(row.NumberNew) || 0;
    const existingUsers = Number(row.NumberExisting) || 0;
    const reactivatedUsers = Number(row.NumberReactive) || 0;
    const monthTotalUsers = Number(row.TotalUsers) || 0;
    
    totalNewUsers += newUsers;
    totalExistingUsers += existingUsers;
    totalReactivatedUsers += reactivatedUsers;
    totalUsers += monthTotalUsers;
  });
  
  if (totalUsers === 0) {
    return { newPercent: 0, existingPercent: 0, reactivatedPercent: 0 };
  }
  
  return {
    newPercent: (totalNewUsers / totalUsers) * 100,
    existingPercent: (totalExistingUsers / totalUsers) * 100,
    reactivatedPercent: (totalReactivatedUsers / totalUsers) * 100
  };
}

/**
 * Calculate weighted spend change for a brand
 */
function calculateSpendChange(overallData) {
  if (!overallData) {
    return {
      spendChangePercent: 0,
      totalSpend: 0
    };
  }
  
  const avgBefore = Number(overallData.avg_amount_before) || 0;
  const avgAfter = Number(overallData.avg_amount_after) || 0;
  const totalSpend = Number(overallData.total_spend) || 0;
  
  if (avgBefore === 0) {
    return {
      spendChangePercent: 0,
      totalSpend: totalSpend
    };
  }
  
  const spendChangePercent = ((avgAfter - avgBefore) / avgBefore) * 100;
  
  return {
    spendChangePercent,
    totalSpend
  };
}

/**
 * Generate CSV content
 */
function generateCSV(data) {
  if (data.length === 0) return '';
  
  const headers = Object.keys(data[0]);
  const csvRows = [headers.join(',')];
  
  data.forEach(row => {
    const values = headers.map(header => {
      const value = row[header];
      // Handle numbers and strings appropriately
      if (typeof value === 'number') {
        return value.toFixed(2);
      }
      return value;
    });
    csvRows.push(values.join(','));
  });
  
  return csvRows.join('\n');
}

/**
 * Main function to calculate venue customer analysis
 */
function calculateVenueCustomerAnalysis() {
  console.log('🚀 Starting venue customer analysis...');
  
  const brandNames = getBrandNames();
  console.log(`📊 Found ${brandNames.length} brands to analyze`);
  
  const results = [];
  let totalNewUsers = 0;
  let totalExistingUsers = 0;
  let totalReactivatedUsers = 0;
  let totalUsers = 0;
  let totalSpendChangeWeighted = 0;
  let totalSpendForWeighting = 0;
  
  // Process each brand
  for (const brandName of brandNames) {
    console.log(`\n🔍 Processing ${brandName}...`);
    
    const monthlyData = loadMonthlyStats(brandName);
    const overallData = loadOverallStats(brandName);
    
    if (monthlyData.length === 0) {
      console.warn(`   ⚠️  No monthly data for ${brandName}`);
      continue;
    }
    
    // Calculate customer percentages
    const customerPercentages = calculateCustomerPercentages(monthlyData);
    
    // Calculate spend change
    const spendChangeData = calculateSpendChange(overallData);
    
    // Accumulate totals for overall calculation
    monthlyData.forEach(row => {
      const newUsers = Number(row.NumberNew) || 0;
      const existingUsers = Number(row.NumberExisting) || 0;
      const reactivatedUsers = Number(row.NumberReactive) || 0;
      const monthTotalUsers = Number(row.TotalUsers) || 0;
      
      totalNewUsers += newUsers;
      totalExistingUsers += existingUsers;
      totalReactivatedUsers += reactivatedUsers;
      totalUsers += monthTotalUsers;
    });
    
    if (spendChangeData.totalSpend > 0) {
      totalSpendChangeWeighted += spendChangeData.spendChangePercent * spendChangeData.totalSpend;
      totalSpendForWeighting += spendChangeData.totalSpend;
    }
    
    results.push({
      Brand: brandName,
      NewCustomersPercent: customerPercentages.newPercent,
      ExistingCustomersPercent: customerPercentages.existingPercent,
      ReactivatedCustomersPercent: customerPercentages.reactivatedPercent,
      SpendChangePercent: spendChangeData.spendChangePercent,
      TotalSpend: spendChangeData.totalSpend
    });
    
    console.log(`   ✅ New: ${customerPercentages.newPercent.toFixed(1)}%, Existing: ${customerPercentages.existingPercent.toFixed(1)}%, Reactivated: ${customerPercentages.reactivatedPercent.toFixed(1)}%`);
    console.log(`   ✅ Spend Change: ${spendChangeData.spendChangePercent.toFixed(1)}%`);
  }
  
  // Calculate overall totals
  const overallNewPercent = totalUsers > 0 ? (totalNewUsers / totalUsers) * 100 : 0;
  const overallExistingPercent = totalUsers > 0 ? (totalExistingUsers / totalUsers) * 100 : 0;
  const overallReactivatedPercent = totalUsers > 0 ? (totalReactivatedUsers / totalUsers) * 100 : 0;
  const overallSpendChangePercent = totalSpendForWeighting > 0 ? totalSpendChangeWeighted / totalSpendForWeighting : 0;
  
  // Add overall row
  results.push({
    Brand: 'TOTAL',
    NewCustomersPercent: overallNewPercent,
    ExistingCustomersPercent: overallExistingPercent,
    ReactivatedCustomersPercent: overallReactivatedPercent,
    SpendChangePercent: overallSpendChangePercent,
    TotalSpend: totalSpendForWeighting
  });
  
  console.log(`\n📈 Overall Totals:`);
  console.log(`   ✅ New: ${overallNewPercent.toFixed(1)}%, Existing: ${overallExistingPercent.toFixed(1)}%, Reactivated: ${overallReactivatedPercent.toFixed(1)}%`);
  console.log(`   ✅ Spend Change: ${overallSpendChangePercent.toFixed(1)}%`);
  
  // Generate and save CSV
  const outputPath = path.join(__dirname, '../public/data/venue_customer_analysis.csv');
  const csvContent = generateCSV(results);
  fs.writeFileSync(outputPath, csvContent);
  
  console.log(`\n✅ Venue customer analysis completed!`);
  console.log(`📄 Output saved to: ${outputPath}`);
  console.log(`📊 Processed ${brandNames.length} brands + 1 total row`);
  
  return results;
}

// Run the analysis
if (import.meta.url === `file://${process.argv[1]}`) {
  calculateVenueCustomerAnalysis();
} 