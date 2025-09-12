#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const CONFIG = {
  merchantLinksPath: path.join(__dirname, '../public/data/merchant_links.csv'),
  goCardlessCsvPath: path.join(__dirname, '../public/data/payments_index-export-EX00048HD2HG83.csv'),
  directDebitCsvsPath: path.join(__dirname, '../public/data/direct-debit-csvs'),
  cleanMappingsPath: path.join(__dirname, '../public/data/clean_entity_mappings.json')
};

// Load data functions
function loadMerchantLinks() {
  const csvContent = fs.readFileSync(CONFIG.merchantLinksPath, 'utf8');
  const lines = csvContent.split('\n');
  const merchants = [];
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim()) {
      const columns = line.split(',');
      if (columns.length >= 6) {
        merchants.push({
          merchant: columns[0],
          airtableName: columns[5],
          code: columns[3]
        });
      }
    }
  }
  
  return merchants;
}

function loadGoCardlessEntities() {
  const csvContent = fs.readFileSync(CONFIG.goCardlessCsvPath, 'utf8');
  const lines = csvContent.split('\n');
  const header = lines[0].split(',');
  const companyNameIndex = header.findIndex(col => col === 'customers.company_name');
  
  const entities = new Set();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim()) {
      const columns = line.split(',');
      if (columns[companyNameIndex] && columns[companyNameIndex].trim()) {
        entities.add(columns[companyNameIndex].replace(/"/g, '').trim());
      }
    }
  }
  
  return Array.from(entities).filter(entity => entity && entity !== 'customers.company_name');
}

function loadDirectDebitEntities() {
  if (!fs.existsSync(CONFIG.directDebitCsvsPath)) {
    return [];
  }
  
  const files = fs.readdirSync(CONFIG.directDebitCsvsPath);
  const csvFiles = files.filter(file => file.endsWith('.csv'));
  
  const entities = new Set();
  csvFiles.forEach(file => {
    // Match both formats: WK01.2025 - W_C 30 Dec 2024 - Entity - WK01.2025 - 30 Dec.csv
    // and WK33.2025 - W_C 11 Aug 2025 - Entity - WK 33 - 11 Aug.csv
    let match = file.match(/WK\d+\.\d+ - W_C \d+ \w+ \d+ - ([^-]+) - WK\d+\.\d+ - \d+ \w+\.csv/);
    if (!match) {
      match = file.match(/WK\d+\.\d+ - W_C \d+ \w+ \d+ - ([^-]+) - WK \d+ - \d+ \w+\.csv/);
    }
    if (match) {
      entities.add(match[1].trim());
    }
  });
  
  return Array.from(entities);
}

function loadCleanMappings() {
  const data = fs.readFileSync(CONFIG.cleanMappingsPath, 'utf8');
  return JSON.parse(data);
}

// Validation functions
function validateCleanMappings() {
  console.log('🔍 Validating Clean Entity Mappings\n');
  
  // Load all data
  const merchants = loadMerchantLinks();
  const goCardlessEntities = loadGoCardlessEntities();
  const directDebitEntities = loadDirectDebitEntities();
  const cleanMappings = loadCleanMappings();
  
  console.log(`📊 Data loaded:`);
  console.log(`  - ${merchants.length} merchants from merchant_links.csv`);
  console.log(`  - ${goCardlessEntities.length} GoCardless entities`);
  console.log(`  - ${directDebitEntities.length} Direct Debit entities`);
  console.log(`  - ${cleanMappings.entityMappings.length} clean mappings\n`);
  
  const errors = [];
  const warnings = [];
  
  // Show all names for reference
  console.log('📋 All Airtable Names from merchant_links.csv:');
  merchants.forEach(m => {
    if (m.airtableName) {
      console.log(`  - "${m.airtableName}"`);
    }
  });
  
  console.log('\n📋 All GoCardless Entities from CSV:');
  goCardlessEntities.forEach(entity => {
    console.log(`  - "${entity}"`);
  });
  
  console.log('\n📋 All Direct Debit Entities from CSV files:');
  directDebitEntities.forEach(entity => {
    console.log(`  - "${entity}"`);
  });
  
  console.log('\n📋 All Display Names in Clean Mappings:');
  cleanMappings.entityMappings.forEach(mapping => {
    console.log(`  - "${mapping.displayName}"`);
  });
  
  console.log('\n📋 All Dashboard Merchants in Clean Mappings:');
  cleanMappings.entityMappings.forEach(mapping => {
    console.log(`  - "${mapping.dashboardMerchant}"`);
  });
  
  console.log('\n📋 All GoCardless Entities in Clean Mappings:');
  const mappedGoCardlessEntities = [];
  cleanMappings.entityMappings.forEach(mapping => {
    mapping.directDebitEntities.forEach(entity => {
      if (entity.gocardlessEntity) {
        mappedGoCardlessEntities.push(entity.gocardlessEntity);
        console.log(`  - "${entity.gocardlessEntity}"`);
      }
    });
  });
  
  console.log('\n📋 All Direct Debit Entities in Clean Mappings:');
  const mappedDirectDebitEntities = [];
  cleanMappings.entityMappings.forEach(mapping => {
    mapping.directDebitEntities.forEach(entity => {
      mappedDirectDebitEntities.push(entity.entity);
      console.log(`  - "${entity.entity}"`);
    });
  });
  
  // Check 1: All merchants from merchant_links.csv should have mappings
  console.log('\n✅ Check 1: Merchant Links Coverage');
  const mappedDisplayNames = cleanMappings.entityMappings.map(m => m.displayName);
  const missingMerchants = merchants.filter(m => 
    m.airtableName && !mappedDisplayNames.includes(m.airtableName)
  );
  
  if (missingMerchants.length === 0) {
    console.log('  ✅ All merchants have mappings');
  } else {
    console.log(`  ❌ Missing mappings for ${missingMerchants.length} merchants:`);
    missingMerchants.forEach(m => console.log(`    - ${m.airtableName}`));
    errors.push(`${missingMerchants.length} missing merchant mappings`);
  }
  
  // Check 2: All GoCardless entities in mappings should exist in CSV
  console.log('\n✅ Check 2: GoCardless Entity Validation');
  const invalidGoCardless = mappedGoCardlessEntities.filter(entity => 
    !goCardlessEntities.includes(entity)
  );
  
  if (invalidGoCardless.length === 0) {
    console.log('  ✅ All GoCardless entities in mappings exist in CSV');
  } else {
    console.log(`  ❌ ${invalidGoCardless.length} GoCardless entities in mappings don't exist in CSV:`);
    invalidGoCardless.forEach(entity => console.log(`    - "${entity}"`));
    errors.push(`${invalidGoCardless.length} invalid GoCardless entities`);
  }
  
  // Check 3: All Direct Debit entities in mappings should exist in CSV files
  console.log('\n✅ Check 3: Direct Debit Entity Validation');
  const invalidDirectDebit = mappedDirectDebitEntities.filter(entity => 
    !directDebitEntities.includes(entity)
  );
  
  if (invalidDirectDebit.length === 0) {
    console.log('  ✅ All Direct Debit entities in mappings exist in CSV files');
  } else {
    console.log(`  ❌ ${invalidDirectDebit.length} Direct Debit entities in mappings don't exist in CSV files:`);
    invalidDirectDebit.forEach(entity => console.log(`    - "${entity}"`));
    errors.push(`${invalidDirectDebit.length} invalid Direct Debit entities`);
  }
  
  // Check 4: No duplicate dashboardMerchant values
  console.log('\n✅ Check 4: Duplicate Dashboard Merchants');
  const dashboardMerchants = cleanMappings.entityMappings.map(m => m.dashboardMerchant);
  const duplicates = dashboardMerchants.filter((merchant, index) => 
    dashboardMerchants.indexOf(merchant) !== index
  );
  
  if (duplicates.length === 0) {
    console.log('  ✅ No duplicate dashboardMerchant values');
  } else {
    console.log(`  ❌ Duplicate dashboardMerchant values:`);
    [...new Set(duplicates)].forEach(merchant => console.log(`    - "${merchant}"`));
    errors.push(`${duplicates.length} duplicate dashboardMerchant values`);
  }
  
  // Check 5: Each GoCardless entity should be mapped exactly once
  console.log('\n✅ Check 5: GoCardless Entity Mapping Count');
  const goCardlessCounts = {};
  mappedGoCardlessEntities.forEach(entity => {
    goCardlessCounts[entity] = (goCardlessCounts[entity] || 0) + 1;
  });
  
  const overMappedGoCardless = Object.entries(goCardlessCounts).filter(([entity, count]) => count > 1);
  const unmappedGoCardless = goCardlessEntities.filter(entity => !mappedGoCardlessEntities.includes(entity));
  
  if (overMappedGoCardless.length === 0 && unmappedGoCardless.length === 0) {
    console.log('  ✅ All GoCardless entities mapped exactly once');
  } else {
    if (overMappedGoCardless.length > 0) {
      console.log(`  ❌ ${overMappedGoCardless.length} GoCardless entities mapped multiple times:`);
      overMappedGoCardless.forEach(([entity, count]) => console.log(`    - "${entity}" (${count} times)`));
      errors.push(`${overMappedGoCardless.length} over-mapped GoCardless entities`);
    }
    if (unmappedGoCardless.length > 0) {
      console.log(`  ⚠️ ${unmappedGoCardless.length} GoCardless entities not mapped:`);
      unmappedGoCardless.forEach(entity => console.log(`    - "${entity}"`));
      warnings.push(`${unmappedGoCardless.length} unmapped GoCardless entities`);
    }
  }
  
  // Check 6: Each Direct Debit entity should be mapped exactly once
  console.log('\n✅ Check 6: Direct Debit Entity Mapping Count');
  const directDebitCounts = {};
  mappedDirectDebitEntities.forEach(entity => {
    directDebitCounts[entity] = (directDebitCounts[entity] || 0) + 1;
  });
  
  const overMappedDirectDebit = Object.entries(directDebitCounts).filter(([entity, count]) => count > 1);
  const unmappedDirectDebit = directDebitEntities.filter(entity => !mappedDirectDebitEntities.includes(entity));
  
  if (overMappedDirectDebit.length === 0 && unmappedDirectDebit.length === 0) {
    console.log('  ✅ All Direct Debit entities mapped exactly once');
  } else {
    if (overMappedDirectDebit.length > 0) {
      console.log(`  ❌ ${overMappedDirectDebit.length} Direct Debit entities mapped multiple times:`);
      overMappedDirectDebit.forEach(([entity, count]) => console.log(`    - "${entity}" (${count} times)`));
      errors.push(`${overMappedDirectDebit.length} over-mapped Direct Debit entities`);
    }
    if (unmappedDirectDebit.length > 0) {
      console.log(`  ⚠️ ${unmappedDirectDebit.length} Direct Debit entities not mapped:`);
      unmappedDirectDebit.forEach(entity => console.log(`    - "${entity}"`));
      warnings.push(`${unmappedDirectDebit.length} unmapped Direct Debit entities`);
    }
  }
  
  // Check 7: Structure validation
  console.log('\n✅ Check 7: Structure Validation');
  cleanMappings.entityMappings.forEach((mapping, index) => {
    if (!mapping.displayName) {
      errors.push(`Mapping ${index}: missing displayName`);
    }
    if (!mapping.dashboardMerchant) {
      errors.push(`Mapping ${index}: missing dashboardMerchant`);
    }
    if (!Array.isArray(mapping.directDebitEntities)) {
      errors.push(`Mapping ${index}: directDebitEntities must be array`);
    }
    
    mapping.directDebitEntities.forEach((entity, entityIndex) => {
      if (!entity.entity) {
        errors.push(`Mapping ${index}, entity ${entityIndex}: missing entity`);
      }
      if (entity.gocardlessEntity === undefined) {
        errors.push(`Mapping ${index}, entity ${entityIndex}: missing gocardlessEntity`);
      }
    });
  });
  
  if (errors.length === 0) {
    console.log('  ✅ All mappings have valid structure');
  } else {
    console.log(`  ❌ ${errors.length} structure errors found`);
  }
  
  // Summary
  console.log('\n📋 Validation Summary:');
  if (errors.length === 0) {
    console.log('🎉 All validations passed! Clean mappings are accurate.');
    if (warnings.length > 0) {
      console.log(`⚠️ ${warnings.length} warnings (these may be acceptable):`);
      warnings.forEach(warning => console.log(`  - ${warning}`));
    }
  } else {
    console.log(`❌ ${errors.length} validation errors found:`);
    errors.forEach(error => console.log(`  - ${error}`));
  }
  
  return errors.length === 0;
}

// Run validation
validateCleanMappings();
