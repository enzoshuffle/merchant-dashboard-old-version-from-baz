#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Required CSV files
const requiredFiles = [
  'public/data/merchant_links.csv',
  'public/data/group_data.csv',
  'public/data/loan_remaining_csv/group_totals.csv',
  'public/data/loan_remaining_csv/group_totals_with_credits.csv'
];

// Check new data structure directories
const monthlyImpactStatsDir = 'public/data/monthly_impact_stats';
const overallImpactStatsDir = 'public/data/overall_impact_stats';
const loanRemainingDir = 'public/data/loan_remaining_csv';

console.log('🔍 Validating CSV files...\n');

let allValid = true;

// Check required files
for (const file of requiredFiles) {
  try {
    if (fs.existsSync(file)) {
      const stats = fs.statSync(file);
      const content = fs.readFileSync(file, 'utf8');
      const lines = content.split('\n').filter(line => line.trim());
      
      if (lines.length > 1) {
        console.log(`✅ ${file} - ${lines.length - 1} data rows`);
      } else {
        console.log(`⚠️  ${file} - File exists but appears empty`);
        allValid = false;
      }
    } else {
      console.log(`❌ ${file} - File not found`);
      allValid = false;
    }
  } catch (error) {
    console.log(`❌ ${file} - Error reading file: ${error.message}`);
    allValid = false;
  }
}

// Check new data structure directories
console.log('\n🔍 Checking new data structure...');

// Check monthly impact stats
console.log('\n📊 Monthly Impact Stats:');
try {
  if (fs.existsSync(monthlyImpactStatsDir)) {
    const files = fs.readdirSync(monthlyImpactStatsDir);
    const csvFiles = files.filter(file => file.endsWith('_monthly_impact_stats_2025.csv'));
    
    if (csvFiles.length > 0) {
      console.log(`✅ Found ${csvFiles.length} monthly impact stats files`);
      
      // Check a few sample files
      const sampleFiles = csvFiles.slice(0, 3);
      for (const file of sampleFiles) {
        const filePath = path.join(monthlyImpactStatsDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const lines = content.split('\n').filter(line => line.trim());
        
        if (lines.length > 1) {
          console.log(`  ✅ ${file} - ${lines.length - 1} data rows`);
        } else {
          console.log(`  ⚠️  ${file} - Appears empty`);
          allValid = false;
        }
      }
      
      if (csvFiles.length > 3) {
        console.log(`  ... and ${csvFiles.length - 3} more files`);
      }
    } else {
      console.log(`❌ No monthly impact stats files found`);
      allValid = false;
    }
  } else {
    console.log(`❌ Directory not found: ${monthlyImpactStatsDir}`);
    allValid = false;
  }
} catch (error) {
  console.log(`❌ Error checking monthly impact stats: ${error.message}`);
  allValid = false;
}

// Check overall impact stats
console.log('\n📈 Overall Impact Stats:');
try {
  if (fs.existsSync(overallImpactStatsDir)) {
    const files = fs.readdirSync(overallImpactStatsDir);
    const csvFiles = files.filter(file => file.endsWith('_overall_impact_stats.csv'));
    
    if (csvFiles.length > 0) {
      console.log(`✅ Found ${csvFiles.length} overall impact stats files`);
      
      // Check a few sample files
      const sampleFiles = csvFiles.slice(0, 3);
      for (const file of sampleFiles) {
        const filePath = path.join(overallImpactStatsDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const lines = content.split('\n').filter(line => line.trim());
        
        if (lines.length > 1) {
          console.log(`  ✅ ${file} - ${lines.length - 1} data rows`);
        } else {
          console.log(`  ⚠️  ${file} - Appears empty`);
          allValid = false;
        }
      }
      
      if (csvFiles.length > 3) {
        console.log(`  ... and ${csvFiles.length - 3} more files`);
      }
    } else {
      console.log(`❌ No overall impact stats files found`);
      allValid = false;
    }
  } else {
    console.log(`❌ Directory not found: ${overallImpactStatsDir}`);
    allValid = false;
  }
} catch (error) {
  console.log(`❌ Error checking overall impact stats: ${error.message}`);
  allValid = false;
}

// Check loan remaining data
console.log('\n💰 Loan Remaining Data:');
try {
  if (fs.existsSync(loanRemainingDir)) {
    const files = fs.readdirSync(loanRemainingDir);
    const csvFiles = files.filter(file => file.endsWith('.csv'));
    
    if (csvFiles.length > 0) {
      console.log(`✅ Found ${csvFiles.length} loan remaining files`);
      
      for (const file of csvFiles) {
        const filePath = path.join(loanRemainingDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const lines = content.split('\n').filter(line => line.trim());
        
        if (lines.length > 1) {
          console.log(`  ✅ ${file} - ${lines.length - 1} data rows`);
        } else {
          console.log(`  ⚠️  ${file} - Appears empty`);
          allValid = false;
        }
      }
    } else {
      console.log(`❌ No loan remaining files found`);
      allValid = false;
    }
  } else {
    console.log(`❌ Directory not found: ${loanRemainingDir}`);
    allValid = false;
  }
} catch (error) {
  console.log(`❌ Error checking loan remaining data: ${error.message}`);
  allValid = false;
}

// Cross-reference brands in group_totals with actual CSV files
console.log('\n🔍 Cross-referencing brands with CSV files...');
try {
  const groupTotalsPath = 'public/data/loan_remaining_csv/group_totals.csv';
  if (fs.existsSync(groupTotalsPath)) {
    const groupTotalsContent = fs.readFileSync(groupTotalsPath, 'utf8');
    const groupTotalsLines = groupTotalsContent.split('\n').filter(line => line.trim());
    
    if (groupTotalsLines.length > 1) {
      const headers = groupTotalsLines[0].split(',').map(h => h.trim());
      const merchantsIndex = headers.indexOf('Merchants Processed');
      
      if (merchantsIndex !== -1) {
        const brandsInGroups = new Set();
        for (let i = 1; i < groupTotalsLines.length; i++) {
          const values = groupTotalsLines[i].split(',').map(v => v.trim());
          if (values[merchantsIndex]) {
            // Remove quotes and split by comma
            const merchants = values[merchantsIndex].replace(/^"|"$/g, '').split(',').map(b => b.trim());
            merchants.forEach(brand => {
              if (brand) brandsInGroups.add(brand);
            });
          }
        }
        
        console.log(`📋 Found ${brandsInGroups.size} unique brands in group_totals.csv`);
        
        // Check each brand has corresponding monthly and overall impact stats files
        const missingMonthly = [];
        const missingOverall = [];
        
        for (const brand of brandsInGroups) {
          const monthlyFileName = `${brand}_monthly_impact_stats_2025.csv`;
          const overallFileName = `${brand}_overall_impact_stats.csv`;
          const monthlyFilePath = path.join(monthlyImpactStatsDir, monthlyFileName);
          const overallFilePath = path.join(overallImpactStatsDir, overallFileName);
          
          if (fs.existsSync(monthlyFilePath)) {
            console.log(`  ✅ ${monthlyFileName} - exists`);
          } else {
            console.log(`  ❌ ${monthlyFileName} - missing`);
            missingMonthly.push(brand);
            allValid = false;
          }
          
          if (fs.existsSync(overallFilePath)) {
            console.log(`  ✅ ${overallFileName} - exists`);
          } else {
            console.log(`  ❌ ${overallFileName} - missing`);
            missingOverall.push(brand);
            allValid = false;
          }
        }
        
        if (missingMonthly.length > 0) {
          console.log(`\n❌ Missing monthly impact stats for brands: ${missingMonthly.join(', ')}`);
        }
        if (missingOverall.length > 0) {
          console.log(`\n❌ Missing overall impact stats for brands: ${missingOverall.join(', ')}`);
        }
        
        if (missingMonthly.length === 0 && missingOverall.length === 0) {
          console.log(`\n✅ All brands in group_totals.csv have corresponding CSV files`);
        }
      } else {
        console.log(`❌ Could not find 'Merchants Processed' column in group_totals.csv`);
        allValid = false;
      }
    } else {
      console.log(`❌ group_totals.csv appears to be empty or invalid`);
      allValid = false;
    }
  } else {
    console.log(`❌ group_totals.csv not found`);
    allValid = false;
  }
} catch (error) {
  console.log(`❌ Error cross-referencing brands: ${error.message}`);
  allValid = false;
}

console.log('\n' + '='.repeat(50));

if (allValid) {
  console.log('🎉 All CSV files are valid and ready for use!');
  process.exit(0);
} else {
  console.log('❌ Some CSV files have issues. Please check the errors above.');
  process.exit(1);
} 