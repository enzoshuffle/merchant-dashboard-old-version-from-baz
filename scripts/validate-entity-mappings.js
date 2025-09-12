#!/usr/bin/env node
/**
 * Entity Mapping Validation Script
 * 
 * This script validates the completeness and consistency of entity mappings by:
 * 1. Checking all GoCardless entities in CSV are mapped
 * 2. Checking all Direct Debit entities in CSV files are mapped
 * 3. Validating nested structures (directDebitEntities, etc.)
 * 4. Ensuring no orphaned mappings exist
 * 5. Checking for duplicates and inconsistencies
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const CONFIG = {
  entityMappingsPath: 'public/data/entity_mappings.json',
  gocardlessCsvPath: 'public/data/payments_index-export-EX00048HD2HG83.csv',
  directDebitCsvsPath: 'public/data/direct-debit-csvs',
  merchantLinksPath: 'public/data/merchant_links.csv'
};

// Colors for console output
const colors = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  reset: '\x1b[0m',
  bold: '\x1b[1m'
};

function log(color, message) {
  console.log(`${color}${message}${colors.reset}`);
}

function logSection(title) {
  console.log('\n' + '='.repeat(60));
  log(colors.bold + colors.cyan, `🔍 ${title}`);
  console.log('='.repeat(60));
}

function logError(message) {
  log(colors.red, `❌ ${message}`);
}

function logSuccess(message) {
  log(colors.green, `✅ ${message}`);
}

function logWarning(message) {
  log(colors.yellow, `⚠️  ${message}`);
}

function logInfo(message) {
  log(colors.blue, `ℹ️  ${message}`);
}

// Load and parse files
function loadEntityMappings() {
  try {
    const data = fs.readFileSync(CONFIG.entityMappingsPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    logError(`Failed to load entity mappings: ${error.message}`);
    process.exit(1);
  }
}

function loadGoCardlessEntities() {
  try {
    const csvContent = fs.readFileSync(CONFIG.gocardlessCsvPath, 'utf8');
    const lines = csvContent.split('\n');
    const header = lines[0].split(',');
    const companyNameIndex = header.findIndex(col => col === 'customers.company_name');
    
    if (companyNameIndex === -1) {
      throw new Error('customers.company_name column not found');
    }
    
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
  } catch (error) {
    logError(`Failed to load GoCardless entities: ${error.message}`);
    process.exit(1);
  }
}

function loadDirectDebitEntities() {
  try {
    if (!fs.existsSync(CONFIG.directDebitCsvsPath)) {
      logWarning(`Direct Debit CSVs directory not found: ${CONFIG.directDebitCsvsPath}`);
      return [];
    }
    
    const files = fs.readdirSync(CONFIG.directDebitCsvsPath);
    const csvFiles = files.filter(file => file.endsWith('.csv'));
    
    const entities = new Set();
    csvFiles.forEach(file => {
      // Extract merchant name from filename pattern: "WK33.2025 - W_C 11 Aug 2025 - [MERCHANT] - WK 33 - 11 Aug.csv"
      const match = file.match(/.*- ([^-]+) - WK/);
      if (match) {
        entities.add(match[1].trim());
      }
    });
    
    return Array.from(entities);
  } catch (error) {
    logError(`Failed to load Direct Debit entities: ${error.message}`);
    process.exit(1);
  }
}

function loadMerchantLinks() {
  try {
    const csvContent = fs.readFileSync(CONFIG.merchantLinksPath, 'utf8');
    const lines = csvContent.split('\n');
    const header = lines[0].split(',');
    
    const merchants = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim()) {
        const columns = line.split(',');
        if (columns.length >= 4) {
          merchants.push({
            merchant: columns[0],
            airtableName: columns[5],
            code: columns[3]
          });
        }
      }
    }
    
    return merchants;
  } catch (error) {
    logError(`Failed to load merchant links: ${error.message}`);
    process.exit(1);
  }
}

// Extract all GoCardless entities from mappings (including nested ones)
function extractGoCardlessEntities(mappings) {
  const entities = new Set();
  
  mappings.entityMappings.forEach(mapping => {
    // Top-level GoCardless entity
    if (mapping.gocardlessEntity) {
      entities.add(mapping.gocardlessEntity);
    }
    
    // Nested GoCardless entities in directDebitEntities
    if (mapping.directDebitEntities) {
      mapping.directDebitEntities.forEach(entity => {
        if (entity.gocardlessEntity) {
          entities.add(entity.gocardlessEntity);
        }
      });
    }
  });
  
  return Array.from(entities);
}

// Normalize entity names for better matching
function normalizeEntityName(name) {
  return name
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,]/g, '')
    .replace(/\b(ltd|limited|inc|incorporated|corp|corporation)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Check if two entity names are equivalent (handles variations)
function areEntityNamesEquivalent(name1, name2) {
  const norm1 = normalizeEntityName(name1);
  const norm2 = normalizeEntityName(name2);
  
  // Exact match
  if (norm1 === norm2) return true;
  
  // One contains the other (for cases like "Bundobust" vs "Bundobust Ltd 6 Mill Hill")
  if (norm1.includes(norm2) || norm2.includes(norm1)) return true;
  
  // Check for common variations
  const variations = [
    ['foundation coffee house', 'foundation coffee house ltd'],
    ['bundobust', 'bundobust ltd'],
    ['bigger boat leisure', 'bigger boat leisure limited'],
    ['pot kettle black', 'pkb bakery ltd']
  ];
  
  for (const [var1, var2] of variations) {
    if ((norm1.includes(var1) && norm2.includes(var2)) || 
        (norm1.includes(var2) && norm2.includes(var1))) {
      return true;
    }
  }
  
  return false;
}

// Extract all display names from mappings
function extractDisplayNames(mappings) {
  return mappings.entityMappings.map(mapping => mapping.displayName);
}

// Extract all dashboard merchants from mappings
function extractDashboardMerchants(mappings) {
  return mappings.entityMappings.map(mapping => mapping.dashboardMerchant);
}

// Validation functions
function validateGoCardlessCoverage(csvEntities, mappedEntities) {
  logSection('GoCardless Entity Coverage');
  
  // Use improved matching logic
  const missing = csvEntities.filter(csvEntity => 
    !mappedEntities.some(mappedEntity => areEntityNamesEquivalent(csvEntity, mappedEntity))
  );
  
  const extra = mappedEntities.filter(mappedEntity => 
    !csvEntities.some(csvEntity => areEntityNamesEquivalent(csvEntity, mappedEntity))
  );
  
  if (missing.length === 0) {
    logSuccess(`All ${csvEntities.length} GoCardless entities from CSV are mapped`);
  } else {
    logError(`Missing ${missing.length} GoCardless entities from CSV:`);
    missing.forEach(entity => logError(`  - "${entity}"`));
  }
  
  if (extra.length > 0) {
    logWarning(`Extra ${extra.length} GoCardless entities in mappings (not in CSV):`);
    extra.forEach(entity => logWarning(`  - "${entity}"`));
  }
  
  return { missing, extra };
}

function validateDirectDebitCoverage(csvEntities, mappedEntities) {
  logSection('Direct Debit Entity Coverage');
  
  const missing = csvEntities.filter(entity => !mappedEntities.includes(entity));
  const extra = mappedEntities.filter(entity => !csvEntities.includes(entity));
  
  if (missing.length === 0) {
    logSuccess(`All ${csvEntities.length} Direct Debit entities from CSV files are mapped`);
  } else {
    logError(`Missing ${missing.length} Direct Debit entities from CSV files:`);
    missing.forEach(entity => logError(`  - "${entity}"`));
  }
  
  if (extra.length > 0) {
    logWarning(`Extra ${extra.length} Direct Debit entities in mappings (not in CSV files):`);
    extra.forEach(entity => logWarning(`  - "${entity}"`));
  }
  
  return { missing, extra };
}

function validateMerchantLinksCoverage(merchantLinks, mappings) {
  logSection('Merchant Links Coverage');
  
  // Extract display names from mappings (these should match Airtable Names)
  const mappedDisplayNames = mappings.entityMappings.map(mapping => mapping.displayName);
  
  // Check conversion flow: Code -> Airtable Name -> displayName -> dashboardMerchant
  const missing = merchantLinks.filter(merchant => {
    const airtableName = merchant.airtableName;
    
    if (!airtableName) {
      logWarning(`Merchant ${merchant.code} has no Airtable Name`);
      return true; // Consider missing if no Airtable Name
    }
    
    // Check if Airtable Name exists as displayName in mappings
    const isMapped = mappedDisplayNames.some(displayName => 
      areEntityNamesEquivalent(airtableName, displayName)
    );
    
    return !isMapped;
  });
  
  // Also check reverse: displayNames that don't have corresponding merchant links
  const unmappedDisplayNames = mappedDisplayNames.filter(displayName => {
    return !merchantLinks.some(merchant => 
      merchant.airtableName && areEntityNamesEquivalent(merchant.airtableName, displayName)
    );
  });
  
  if (missing.length === 0) {
    logSuccess(`All ${merchantLinks.length} merchants from merchant_links.csv have corresponding mappings`);
  } else {
    logError(`Missing ${missing.length} merchants from merchant_links.csv:`);
    missing.forEach(merchant => {
      logError(`  - "${merchant.airtableName || merchant.merchant}" (Code: ${merchant.code})`);
    });
  }
  
  if (unmappedDisplayNames.length > 0) {
    logWarning(`Found ${unmappedDisplayNames.length} displayNames in mappings without merchant links:`);
    unmappedDisplayNames.forEach(name => logWarning(`  - "${name}"`));
  }
  
  return missing;
}

function validateDuplicates(mappings) {
  logSection('Duplicate Detection');
  
  const displayNames = extractDisplayNames(mappings);
  const dashboardMerchants = extractDashboardMerchants(mappings);
  const goCardlessEntities = extractGoCardlessEntities(mappings);
  
  const duplicateDisplayNames = displayNames.filter((name, index) => 
    displayNames.indexOf(name) !== index
  );
  const duplicateDashboardMerchants = dashboardMerchants.filter((name, index) => 
    dashboardMerchants.indexOf(name) !== index
  );
  const duplicateGoCardlessEntities = goCardlessEntities.filter((name, index) => 
    goCardlessEntities.indexOf(name) !== index
  );
  
  let hasDuplicates = false;
  
  if (duplicateDisplayNames.length > 0) {
    logError(`Duplicate display names found:`);
    [...new Set(duplicateDisplayNames)].forEach(name => logError(`  - "${name}"`));
    hasDuplicates = true;
  }
  
  if (duplicateDashboardMerchants.length > 0) {
    logError(`Duplicate dashboard merchants found:`);
    [...new Set(duplicateDashboardMerchants)].forEach(name => logError(`  - "${name}"`));
    hasDuplicates = true;
  }
  
  if (duplicateGoCardlessEntities.length > 0) {
    logError(`Duplicate GoCardless entities found:`);
    [...new Set(duplicateGoCardlessEntities)].forEach(name => logError(`  - "${name}"`));
    hasDuplicates = true;
  }
  
  if (!hasDuplicates) {
    logSuccess('No duplicates found');
  }
  
  return hasDuplicates;
}

function validateNestedStructures(mappings) {
  logSection('Nested Structure Validation');
  
  let issues = 0;
  
  mappings.entityMappings.forEach((mapping, index) => {
    // Check directDebitEntities structure
    if (mapping.directDebitEntities) {
      mapping.directDebitEntities.forEach((entity, entityIndex) => {
        if (!entity.entity) {
          logError(`Mapping ${index}: directDebitEntity ${entityIndex} missing 'entity' field`);
          issues++;
        }
        if (!entity.cityId) {
          logError(`Mapping ${index}: directDebitEntity ${entityIndex} missing 'cityId' field`);
          issues++;
        }
        if (!entity.location) {
          logError(`Mapping ${index}: directDebitEntity ${entityIndex} missing 'location' field`);
          issues++;
        }
        if (!entity.searchTerms || !Array.isArray(entity.searchTerms)) {
          logError(`Mapping ${index}: directDebitEntity ${entityIndex} missing or invalid 'searchTerms' field`);
          issues++;
        }
      });
    }
    
    // Check fallbackEntity structure
    if (mapping.fallbackEntity) {
      if (!mapping.fallbackEntity.entity) {
        logError(`Mapping ${index}: fallbackEntity missing 'entity' field`);
        issues++;
      }
      if (!mapping.fallbackEntity.cityId) {
        logError(`Mapping ${index}: fallbackEntity missing 'cityId' field`);
        issues++;
      }
      if (!mapping.fallbackEntity.location) {
        logError(`Mapping ${index}: fallbackEntity missing 'location' field`);
        issues++;
      }
    }
  });
  
  if (issues === 0) {
    logSuccess('All nested structures are valid');
  } else {
    logError(`Found ${issues} nested structure issues`);
  }
  
  return issues;
}

function generateSummary(results) {
  logSection('Validation Summary');
  
  const totalIssues = results.goCardlessCoverage.missing.length + 
                     results.directDebitCoverage.missing.length +
                     results.merchantLinksCoverage.length +
                     (results.hasDuplicates ? 1 : 0) +
                     results.nestedStructureIssues;
  
  if (totalIssues === 0) {
    logSuccess('🎉 All validations passed! Entity mappings are complete and consistent.');
  } else {
    logError(`❌ Found ${totalIssues} total issues that need attention.`);
    logInfo('Run this script regularly to maintain data integrity.');
  }
  
  // Generate actionable recommendations
  if (totalIssues > 0) {
    logSection('Recommended Actions');
    
    if (results.goCardlessCoverage.missing.length > 0) {
      logInfo('1. Add missing GoCardless entities to entity_mappings.json');
    }
    if (results.directDebitCoverage.missing.length > 0) {
      logInfo('2. Add missing Direct Debit entities to entity_mappings.json');
    }
    if (results.merchantLinksCoverage.length > 0) {
      logInfo('3. Add missing merchants from merchant_links.csv to entity_mappings.json');
    }
    if (results.hasDuplicates) {
      logInfo('4. Remove duplicate entries from entity_mappings.json');
    }
    if (results.nestedStructureIssues > 0) {
      logInfo('5. Fix nested structure issues in entity_mappings.json');
    }
  }
}

// Main execution
function main() {
  log(colors.bold + colors.magenta, '🔍 Entity Mapping Validation Script');
  log(colors.cyan, 'Checking completeness and consistency of entity mappings...\n');
  
  // Load all data
  const mappings = loadEntityMappings();
  const goCardlessEntities = loadGoCardlessEntities();
  const directDebitEntities = loadDirectDebitEntities();
  const merchantLinks = loadMerchantLinks();
  
  // Extract mapped entities
  const mappedGoCardlessEntities = extractGoCardlessEntities(mappings);
  const mappedDisplayNames = extractDisplayNames(mappings);
  
  // Run validations
  const results = {
    goCardlessCoverage: validateGoCardlessCoverage(goCardlessEntities, mappedGoCardlessEntities),
    directDebitCoverage: validateDirectDebitCoverage(directDebitEntities, mappedDisplayNames),
    merchantLinksCoverage: validateMerchantLinksCoverage(merchantLinks, mappings),
    hasDuplicates: validateDuplicates(mappings),
    nestedStructureIssues: validateNestedStructures(mappings)
  };
  
  // Generate summary
  generateSummary(results);
  
  // Exit with appropriate code
  const totalIssues = results.goCardlessCoverage.missing.length + 
                     results.directDebitCoverage.missing.length +
                     results.merchantLinksCoverage.length +
                     (results.hasDuplicates ? 1 : 0) +
                     results.nestedStructureIssues;
  
  process.exit(totalIssues > 0 ? 1 : 0);
}

// Run the script
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export {
  loadEntityMappings,
  loadGoCardlessEntities,
  loadDirectDebitEntities,
  loadMerchantLinks,
  extractGoCardlessEntities,
  validateGoCardlessCoverage,
  validateDirectDebitCoverage,
  validateMerchantLinksCoverage,
  validateDuplicates,
  validateNestedStructures
};
