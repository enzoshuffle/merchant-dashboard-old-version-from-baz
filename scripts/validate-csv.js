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
  'public/data/group_mapping.csv'
];

// Check brand timeseries directory
const brandTimeseriesDir = 'public/data/brand_timeseries';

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

// Check brand timeseries directory and cross-reference with group_mapping
console.log('\n🔍 Checking brand timeseries files...');
try {
  if (fs.existsSync(brandTimeseriesDir)) {
    const files = fs.readdirSync(brandTimeseriesDir);
    const csvFiles = files.filter(file => file.endsWith('.csv'));
    
    if (csvFiles.length > 0) {
      console.log(`✅ Found ${csvFiles.length} brand CSV files`);
      
      // Check a few sample files
      const sampleFiles = csvFiles.slice(0, 3);
      for (const file of sampleFiles) {
        const filePath = path.join(brandTimeseriesDir, file);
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
      console.log(`❌ No CSV files found in ${brandTimeseriesDir}`);
      allValid = false;
    }
  } else {
    console.log(`❌ Directory not found: ${brandTimeseriesDir}`);
    allValid = false;
  }
} catch (error) {
  console.log(`❌ Error checking brand timeseries: ${error.message}`);
  allValid = false;
}

// Cross-reference brands in group_mapping with actual CSV files
console.log('\n🔍 Cross-referencing brands with CSV files...');
try {
  const groupMappingPath = 'public/data/group_mapping.csv';
  if (fs.existsSync(groupMappingPath)) {
    const groupMappingContent = fs.readFileSync(groupMappingPath, 'utf8');
    const groupMappingLines = groupMappingContent.split('\n').filter(line => line.trim());
    
    if (groupMappingLines.length > 1) {
      const headers = groupMappingLines[0].split(',').map(h => h.trim());
      const brandIndex = headers.indexOf('Brand');
      
      if (brandIndex !== -1) {
        const brandsInMapping = [];
        for (let i = 1; i < groupMappingLines.length; i++) {
          const values = groupMappingLines[i].split(',').map(v => v.trim());
          if (values[brandIndex]) {
            brandsInMapping.push(values[brandIndex]);
          }
        }
        
        console.log(`📋 Found ${brandsInMapping.length} brands in group_mapping.csv`);
        
        // Check each brand has a corresponding CSV file
        const missingBrands = [];
        for (const brand of brandsInMapping) {
          const brandFileName = `${brand}.csv`;
          const brandFilePath = path.join(brandTimeseriesDir, brandFileName);
          
          if (fs.existsSync(brandFilePath)) {
            console.log(`  ✅ ${brandFileName} - exists`);
          } else {
            console.log(`  ❌ ${brandFileName} - missing`);
            missingBrands.push(brand);
            allValid = false;
          }
        }
        
        if (missingBrands.length > 0) {
          console.log(`\n❌ Missing CSV files for brands: ${missingBrands.join(', ')}`);
        } else {
          console.log(`\n✅ All brands in group_mapping.csv have corresponding CSV files`);
        }
      } else {
        console.log(`❌ Could not find 'Brand' column in group_mapping.csv`);
        allValid = false;
      }
    } else {
      console.log(`❌ group_mapping.csv appears to be empty or invalid`);
      allValid = false;
    }
  } else {
    console.log(`❌ group_mapping.csv not found`);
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