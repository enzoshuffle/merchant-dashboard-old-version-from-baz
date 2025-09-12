#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Test configuration
const CONFIG = {
  merchantLinksPath: path.join(__dirname, '../public/data/merchant_links.csv'),
  goCardlessCsvPath: path.join(__dirname, '../public/data/payments_index-export-EX00048HD2HG83.csv'),
  directDebitCsvsPath: path.join(__dirname, '../public/data/direct-debit-csvs'),
  cleanMappingsPath: path.join(__dirname, '../public/data/clean_entity_mappings.json')
};

// Test functions
function testLoadMerchantLinks() {
  console.log('🧪 Testing: Load merchant links...');
  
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
  
  console.log(`✅ Loaded ${merchants.length} merchants`);
  console.log('Sample merchants:', merchants.slice(0, 3));
  return merchants;
}

function testLoadGoCardlessEntities() {
  console.log('🧪 Testing: Load GoCardless entities...');
  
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
  
  const entityArray = Array.from(entities).filter(entity => entity && entity !== 'customers.company_name');
  console.log(`✅ Loaded ${entityArray.length} GoCardless entities`);
  console.log('Sample entities:', entityArray.slice(0, 3));
  return entityArray;
}

function testLoadDirectDebitEntities() {
  console.log('🧪 Testing: Load Direct Debit entities...');
  
  if (!fs.existsSync(CONFIG.directDebitCsvsPath)) {
    console.log('⚠️ Direct Debit CSVs directory not found');
    return [];
  }
  
  const files = fs.readdirSync(CONFIG.directDebitCsvsPath);
  const csvFiles = files.filter(file => file.endsWith('.csv'));
  
  const entities = new Set();
  csvFiles.forEach(file => {
    // Extract entity name from filename: "WK01.2025 - W_C 30 Dec 2024 - Entity Name - WK01.2025 - 30 Dec.csv"
    const match = file.match(/WK\d+\.\d+ - W_C \d+ \w+ \d+ - ([^-]+) - WK\d+\.\d+ - \d+ \w+\.csv/);
    if (match) {
      entities.add(match[1].trim());
    }
  });
  
  const entityArray = Array.from(entities);
  console.log(`✅ Loaded ${entityArray.length} Direct Debit entities`);
  console.log('Sample entities:', entityArray.slice(0, 3));
  return entityArray;
}

function testCreateEmptyCleanFile() {
  console.log('🧪 Testing: Create empty clean mappings file...');
  
  const emptyMappings = {
    entityMappings: []
  };
  
  fs.writeFileSync(CONFIG.cleanMappingsPath, JSON.stringify(emptyMappings, null, 2));
  console.log(`✅ Created empty clean mappings file: ${CONFIG.cleanMappingsPath}`);
  return emptyMappings;
}

function testBuildSimpleMappings(merchants, goCardlessEntities, directDebitEntities) {
  console.log('🧪 Testing: Build simple mappings programmatically...');
  
  const simpleMappings = [];
  
  merchants.forEach(merchant => {
    // Find exact matches
    const goCardlessMatches = goCardlessEntities.filter(entity => 
      entity.toLowerCase() === merchant.airtableName.toLowerCase()
    );
    
    const directDebitMatches = directDebitEntities.filter(entity => 
      entity.toLowerCase() === merchant.airtableName.toLowerCase()
    );
    
    // Only create mapping if we have matches
    if (goCardlessMatches.length > 0 || directDebitMatches.length > 0) {
      const mapping = {
        displayName: merchant.airtableName,
        dashboardMerchant: merchant.airtableName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''),
        directDebitEntities: []
      };
      
      // Add GoCardless matches
      goCardlessMatches.forEach(entity => {
        mapping.directDebitEntities.push({
          entity: entity,
          gocardlessEntity: entity
        });
      });
      
      // Add Direct Debit matches (without GoCardless)
      directDebitMatches.forEach(entity => {
        if (!goCardlessMatches.includes(entity)) {
          mapping.directDebitEntities.push({
            entity: entity,
            gocardlessEntity: null
          });
        }
      });
      
      simpleMappings.push(mapping);
      console.log(`✅ Built mapping for: ${merchant.airtableName}`);
    } else {
      console.log(`⚠️ No matches found for: ${merchant.airtableName} (needs manual mapping)`);
    }
  });
  
  console.log(`✅ Built ${simpleMappings.length} simple mappings programmatically`);
  return simpleMappings;
}

function testManualMappingExample() {
  console.log('🧪 Testing: Manual mapping example (Bold Street Coffee)...');
  
  // This would be manually created based on the complex rules
  const boldStreetMapping = {
    displayName: "Bold Street Coffee",
    dashboardMerchant: "bold_street_coffee",
    directDebitEntities: [
      {
        entity: "Bold Street Coffee Manchester",
        gocardlessEntity: "Bold Street Coffee Manchester (Bold Manchester Trading)"
      },
      {
        entity: "Bold Street Coffee Liverpool", 
        gocardlessEntity: "Bold Street Coffee Liverpool (Bold Liverpool Trading)"
      },
      {
        entity: "Bold Street Coffee Uni",
        gocardlessEntity: "Bold Uni Trading t/a BSC"
      },
      {
        entity: "Bold Street Coffee Plaza",
        gocardlessEntity: "BSC Plaza"
      },
      {
        entity: "Bold Street Coffee Kampus",
        gocardlessEntity: "Bold Kampus"
      }
    ]
  };
  
  console.log('Manual mapping example:', JSON.stringify(boldStreetMapping, null, 2));
  return boldStreetMapping;
}

function testComplexGrouping(merchants, goCardlessEntities, directDebitEntities) {
  console.log('🧪 Testing: Complex grouping example...');
  
  // Look for merchants that might have multiple related entities
  const complexMerchant = merchants.find(m => 
    m.airtableName.toLowerCase().includes('el bandito') || 
    m.airtableName.toLowerCase().includes('salt dog') ||
    m.airtableName.toLowerCase().includes('bold street')
  );
  
  if (!complexMerchant) {
    console.log('No complex merchant found for testing');
    return null;
  }
  
  console.log('Complex merchant:', complexMerchant);
  
  // Find ALL related entities (exact matches + fuzzy matches for grouping)
  const relatedGoCardless = goCardlessEntities.filter(entity => {
    const baseName = complexMerchant.airtableName.toLowerCase();
    const entityName = entity.toLowerCase();
    
    // Exact match
    if (entityName === baseName) return true;
    
    // Contains the base name (for grouping)
    if (entityName.includes(baseName) || baseName.includes(entityName.split(' ')[0])) return true;
    
    return false;
  });
  
  const relatedDirectDebit = directDebitEntities.filter(entity => {
    const baseName = complexMerchant.airtableName.toLowerCase();
    const entityName = entity.toLowerCase();
    
    // Exact match
    if (entityName === baseName) return true;
    
    // Contains the base name (for grouping)
    if (entityName.includes(baseName) || baseName.includes(entityName.split(' ')[0])) return true;
    
    return false;
  });
  
  console.log('Related GoCardless entities:', relatedGoCardless);
  console.log('Related Direct Debit entities:', relatedDirectDebit);
  
  // Create grouped mapping
  const groupedMapping = {
    displayName: complexMerchant.airtableName,
    dashboardMerchant: complexMerchant.airtableName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''),
    directDebitEntities: []
  };
  
  // Add all related entities
  [...relatedGoCardless, ...relatedDirectDebit].forEach(entity => {
    const isGoCardless = relatedGoCardless.includes(entity);
    groupedMapping.directDebitEntities.push({
      entity: entity,
      gocardlessEntity: isGoCardless ? entity : null
    });
  });
  
  console.log('Grouped mapping:', JSON.stringify(groupedMapping, null, 2));
  return groupedMapping;
}

function testValidateCleanMapping(cleanMapping) {
  console.log('🧪 Testing: Validate clean mapping structure...');
  
  const errors = [];
  
  // Check required fields
  if (!cleanMapping.displayName) errors.push('Missing displayName');
  if (!cleanMapping.dashboardMerchant) errors.push('Missing dashboardMerchant');
  if (!Array.isArray(cleanMapping.directDebitEntities)) errors.push('directDebitEntities must be array');
  
  // Check directDebitEntities structure
  cleanMapping.directDebitEntities.forEach((entity, index) => {
    if (!entity.entity) errors.push(`directDebitEntities[${index}] missing entity`);
    if (entity.gocardlessEntity === undefined) errors.push(`directDebitEntities[${index}] missing gocardlessEntity`);
  });
  
  if (errors.length === 0) {
    console.log('✅ Clean mapping structure is valid');
  } else {
    console.log('❌ Clean mapping structure errors:', errors);
  }
  
  return errors.length === 0;
}

// Main test runner
function runTests() {
  console.log('🚀 Starting Clean Mappings Test Suite\n');
  
  try {
    const merchants = testLoadMerchantLinks();
    console.log('');
    
    const goCardlessEntities = testLoadGoCardlessEntities();
    console.log('');
    
    const directDebitEntities = testLoadDirectDebitEntities();
    console.log('');
    
    const cleanMapping = testCreateCleanMapping(merchants, goCardlessEntities, directDebitEntities);
    console.log('');
    
    const groupedMapping = testComplexGrouping(merchants, goCardlessEntities, directDebitEntities);
    console.log('');
    
    const isValid = testValidateCleanMapping(cleanMapping);
    console.log('');
    
    if (isValid) {
      console.log('🎉 All tests passed! Clean mapping structure is ready.');
    } else {
      console.log('❌ Tests failed. Fix issues before proceeding.');
    }
    
  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
  }
}

// Run tests
runTests();
