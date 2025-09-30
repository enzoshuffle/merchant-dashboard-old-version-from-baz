#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Parse CSV content into array of objects
 */
function parseCSV(csvContent) {
  const lines = csvContent.split('\n').filter(line => line.trim());
  if (lines.length === 0) return [];
  
  const headers = lines[0].split(',').map(h => h.trim());
  
  return lines.slice(1).map(line => {
    const values = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    
    return headers.reduce((obj, header, i) => {
      let value = values[i] || '';
      
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.slice(1, -1);
      }
      
      // Keep certain fields as strings, convert others to numbers
      const stringFields = ['Group Name', 'Merchants Processed', 'Merchants Missing', 'Merchant'];
      if (stringFields.includes(header)) {
        obj[header] = value;
      } else {
        // Convert numeric values
        const numValue = parseFloat(value);
        obj[header] = isNaN(numValue) ? value : numValue;
      }
      
      return obj;
    }, {});
  });
}

/**
 * Calculate brand impact using the new formula
 */
function calculateBrandImpact(brandData) {
  const {
    new_spend = 0,
    reactivated_spend = 0,
    existing_spend = 0,
    total_spend = 0,
    avg_amount_before = 0,
    avg_amount_after = 0,
    capped_amount = 0
  } = brandData;
  
  // Validate required fields
  if (total_spend === 0) {
    throw new Error(`Total spend is 0 for brand data: ${JSON.stringify(brandData)}`);
  }
  
  if (avg_amount_after === 0) {
    throw new Error(`Average amount after is 0 for brand data: ${JSON.stringify(brandData)}`);
  }
  
  // Calculate using the new formula
  const aovMultiplier = avg_amount_before < avg_amount_after ? (avg_amount_before / avg_amount_after) : 1;
  
  // Calculate ratio of capped to total spend
  const cappedRatio = total_spend > 0 ? capped_amount / total_spend : 1;  
  
  // Apply capped ratio to cost calculations
  const costOfGoods = (new_spend + reactivated_spend) * 0.3 * cappedRatio;
  const missedRevenue = existing_spend * aovMultiplier * cappedRatio;  
  const netCost = (total_spend / 2) - costOfGoods - missedRevenue;
  const roi = netCost / (total_spend / 2);
  
  return {
    costOfGoods,
    missedRevenue,
    netCost,
    roi,
    totalSpend: total_spend,
    cappedAmount: capped_amount,
    cappedRatio
  };
}

/**
 * Load brand data from overall_impact_stats
 */
function loadBrandData(brandName) {
  const filePath = path.join(__dirname, `../public/data/overall_impact_stats/${brandName}_overall_impact_stats.csv`);
  
  if (!fs.existsSync(filePath)) {
    throw new Error(`Brand data file not found: ${filePath}`);
  }
  
  const csvContent = fs.readFileSync(filePath, 'utf8');
  const data = parseCSV(csvContent);
  
  if (data.length === 0) {
    throw new Error(`No data found in brand file: ${filePath}`);
  }
  
  return data[0]; // Return first (and should be only) row
}

/**
 * Calculate group impact by summing individual brand impacts
 */
function calculateGroupImpact(brandNames) {
  let totalCostOfGoods = 0;
  let totalMissedRevenue = 0;
  let totalNetCost = 0;
  let totalSpend = 0;
  let totalCappedSpend = 0;
  const brandImpacts = [];
  
  for (const brandName of brandNames) {
    try {
      const brandData = loadBrandData(brandName);
      const impact = calculateBrandImpact(brandData);
      
      totalCostOfGoods += impact.costOfGoods;
      totalMissedRevenue += impact.missedRevenue;
      totalNetCost += impact.netCost;
      totalSpend += impact.totalSpend;
      totalCappedSpend += brandData.capped_amount;
      
      brandImpacts.push({
        brandName,
        ...impact,
        cappedSpend: brandData.capped_amount
      });
      
    } catch (error) {
      console.error(`❌ Warning: Skipping brand "${brandName}" - ${error.message}`);
      // Continue processing other brands instead of failing completely
    }
  }
  
  // Calculate group ROI
  const groupRoi = totalCappedSpend > 0 ? totalNetCost / (totalCappedSpend / 2) : 0;
  
  return {
    totalCostOfGoods,
    totalMissedRevenue,
    totalNetCost,
    groupRoi,
    totalSpend,
    totalCappedSpend,
    brandImpacts
  };
}

/**
 * Load group data from loan_remaining_csv
 */
function loadGroupData() {
  const groupTotalsPath = path.join(__dirname, '../public/data/loan_remaining_csv/group_totals.csv');
  const groupCreditsPath = path.join(__dirname, '../public/data/loan_remaining_csv/group_totals_with_credits.csv');
  
  if (!fs.existsSync(groupTotalsPath)) {
    throw new Error(`Group totals file not found: ${groupTotalsPath}`);
  }
  
  if (!fs.existsSync(groupCreditsPath)) {
    throw new Error(`Group credits file not found: ${groupCreditsPath}`);
  }
  
  const groupTotalsContent = fs.readFileSync(groupTotalsPath, 'utf8');
  const groupCreditsContent = fs.readFileSync(groupCreditsPath, 'utf8');
  
  const groupTotals = parseCSV(groupTotalsContent);
  const groupCredits = parseCSV(groupCreditsContent);
  
  return { groupTotals, groupCredits };
}

/**
 * Extract brand names from merchants processed string
 */
function extractBrandNames(merchantsProcessed) {
  if (!merchantsProcessed) return [];
  
  // Remove quotes if present
  const cleanMerchants = merchantsProcessed.replace(/^"|"$/g, '');
  
  // Split by comma and clean up each brand name
  return cleanMerchants.split(',').map(brand => brand.trim()).filter(brand => brand !== '');
}

/**
 * Generate merchant links for missing merchants
 */
function generateMerchantLinks(groupTotals) {
  const merchantLinksPath = path.join(__dirname, '../public/data/merchant_links.csv');
  let existingLinks = [];
  
  if (fs.existsSync(merchantLinksPath)) {
    const linksContent = fs.readFileSync(merchantLinksPath, 'utf8');
    existingLinks = parseCSV(linksContent);
  }
  
  // Get existing merchants (using the Merchant column)
  const existingMerchants = new Set(existingLinks.map(link => link.Merchant));
  const newLinks = [];
  
  // Generate links for merchant groups (not individual brands)
  for (const group of groupTotals) {
    const groupName = group['Group Name'];
    
    // Only create link if this merchant group doesn't already have one
    if (!existingMerchants.has(groupName)) {
      const randomCode = generateRandomLinkId();
      const linkId = `${groupName.toLowerCase().replace(/[^a-z0-9]/g, ' ').trim().replace(/\s+/g, ' ')}${randomCode}`;
      const fullLink = `https://shuffle-merchant-dashboard.lovable.app/?linkID=${encodeURIComponent(linkId)}`;
      
      newLinks.push({
        'Merchant': groupName,
        'Link ID': linkId,
        'LastUpdated': 'End May', // Using existing format
        'Code': randomCode,
        'Link': fullLink,
        'Airtable Name': '', // Empty for now
        '🔐 Softr Record ID': '' // Empty for now
      });
      
      existingMerchants.add(groupName);
    }
  }
  
  if (newLinks.length > 0) {
    // Combine existing and new links
    const allLinks = [...existingLinks, ...newLinks];
    const csvContent = generateCSV(allLinks);
    fs.writeFileSync(merchantLinksPath, csvContent);
    console.log(`📝 Generated ${newLinks.length} new merchant links`);
    
    // Log the new links for reference
    newLinks.forEach(link => {
      console.log(`   ✅ ${link.Merchant}: ${link.Link}`);
    });
  } else {
    console.log(`📝 No new merchant links needed - all ${groupTotals.length} merchants already have links`);
  }
  
  return newLinks;
}

/**
 * Generate random 5-character link ID
 */
function generateRandomLinkId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generate CSV content from array of objects
 */
function generateCSV(data) {
  if (data.length === 0) return '';
  
  const headers = Object.keys(data[0]);
  const csvRows = [headers.join(',')];
  
  for (const row of data) {
    const values = headers.map(header => {
      const value = row[header];
      // Quote values that contain commas or quotes
      if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    });
    csvRows.push(values.join(','));
  }
  
  return csvRows.join('\n');
}

/**
 * Test the calculation with provided sample data
 */
function runTestCalculation() {
  console.log('🧪 Running test calculation...');
  
  const testData = {
    new_spend: 300,
    reactivated_spend: 200,
    existing_spend: 500,
    total_spend: 1000,
    avg_amount_before: 5,
    avg_amount_after: 10,
    capped_amount: 800  // 80% of total spend
  };
  
  const result = calculateBrandImpact(testData);
  
  console.log('📊 Test Results:');
  console.log(`   Capped Ratio: ${result.cappedRatio} (expected: 0.8)`);
  console.log(`   Cost of Goods: ${result.costOfGoods} (expected: 120)`);
  console.log(`   Missed Revenue: ${result.missedRevenue} (expected: 200)`);
  console.log(`   Net Cost: ${result.netCost} (expected: 180)`);
  console.log(`   ROI: ${result.roi} (expected: 0.36)`);
  
  const isCorrect = 
    Math.abs(result.cappedRatio - 0.8) < 0.01 &&
    Math.abs(result.costOfGoods - 120) < 0.01 &&
    Math.abs(result.missedRevenue - 200) < 0.01 &&
    Math.abs(result.netCost - 180) < 0.01 &&
    Math.abs(result.roi - 0.36) < 0.01;
  
  if (isCorrect) {
    console.log('✅ Test calculation passed!');
  } else {
    console.log('❌ Test calculation failed!');
    throw new Error('Test calculation did not match expected results');
  }
}

/**
 * Update the last-updated.json file with current date
 */
function updateLastUpdatedFile() {
  const now = new Date();
  const lastUpdated = now.toISOString().split('T')[0]; // YYYY-MM-DD format
  const lastUpdatedFormatted = now.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  
  const lastUpdatedData = {
    lastUpdated,
    lastUpdatedFormatted,
    timestamp: now.toISOString()
  };
  
  const outputPath = path.join(__dirname, '../public/data/last-updated.json');
  fs.writeFileSync(outputPath, JSON.stringify(lastUpdatedData, null, 2));
  
  console.log(`📅 Updated last-updated.json with date: ${lastUpdatedFormatted}`);
}

/**
 * Main function to process all groups
 */
function processAllGroups() {
  console.log('🚀 Starting group impact calculation...');
  
  try {
    // Run test calculation first
    runTestCalculation();
    
    // Load group data
    const { groupTotals, groupCredits } = loadGroupData();
    console.log(`📊 Loaded ${groupTotals.length} groups`);
    
    // Generate merchant links for missing merchants
    const newLinks = generateMerchantLinks(groupTotals);
    
    // Calculate impact for each group
    const results = [];
    
    for (const group of groupTotals) {
      const groupName = group['Group Name'];
      const brandNames = extractBrandNames(group['Merchants Processed']);
      
      console.log(`\n📈 Processing group: ${groupName} (${brandNames.length} brands)`);
      
      try {
        const groupImpact = calculateGroupImpact(brandNames);
        
        // Find corresponding credit data
        const creditData = groupCredits.find(credit => credit['Group Name'] === groupName);
        const loanCredits = creditData ? creditData['Loan Credits'] : 0;
        const totalSpend = creditData ? creditData['Total Spend'] : 0;
        const totalCappedSpend = creditData ? creditData['Capped Spend'] : 0;
        
        const loanCompleted = totalCappedSpend;
        const loanRemaining = loanCredits - totalCappedSpend;
        
        results.push({
          'Merchant': groupName,
          'LoanCompleted': loanCompleted,
          'LoanRemaining': loanRemaining,
          'Preapproved': 'No',  // Set to "No" for all groups as requested
          'PreapprovedLoan': 0,  // Set to 0 for all groups as requested
          'CostGoods': groupImpact.totalCostOfGoods,
          'MissedRevenue': groupImpact.totalMissedRevenue,
          'NetCost': groupImpact.totalNetCost,
          'GroupROI': groupImpact.groupRoi,
          'TotalSpend': totalSpend,  // Use total spend from group data
          'CappedSpend': totalCappedSpend,  // Use capped spend from group data
          'BrandCount': brandNames.length,
          'BrandDetails': JSON.stringify(groupImpact.brandImpacts.map(b => ({
            brand: b.brandName,
            costOfGoods: b.costOfGoods,
            missedRevenue: b.missedRevenue,
            netCost: b.netCost,
            roi: b.roi,
            totalSpend: b.totalSpend,
            cappedSpend: b.cappedSpend
          })))
        });
        
        console.log(`   ✅ Cost of Goods: £${groupImpact.totalCostOfGoods.toFixed(2)}`);
        console.log(`   ✅ Missed Revenue: £${groupImpact.totalMissedRevenue.toFixed(2)}`);
        console.log(`   ✅ Net Cost: £${groupImpact.totalNetCost.toFixed(2)}`);
        console.log(`   ✅ ROI: ${(groupImpact.groupRoi * 100).toFixed(1)}%`);
        console.log(`   ✅ Capped Spend: £${groupImpact.totalCappedSpend.toFixed(2)}`);
        
      } catch (error) {
        console.error(`❌ Error processing group "${groupName}":`, error.message);
        throw error;
      }
    }
    
    // Generate new group_data.csv
    const outputPath = path.join(__dirname, '../public/data/group_data.csv');
    const csvContent = generateCSV(results);
    fs.writeFileSync(outputPath, csvContent);
    
    console.log(`\n💾 Generated new group_data.csv with ${results.length} groups`);
    console.log(`📁 Output saved to: ${outputPath}`);
    
    if (newLinks.length > 0) {
      console.log(`📝 Generated ${newLinks.length} new merchant links`);
    }
    
    // Update the last-updated.json file
    updateLastUpdatedFile();
    
    console.log('\n✅ Group impact calculation completed successfully!');
    
  } catch (error) {
    console.error('❌ Script failed:', error.message);
    process.exit(1);
  }
}

// Run the script
processAllGroups(); 