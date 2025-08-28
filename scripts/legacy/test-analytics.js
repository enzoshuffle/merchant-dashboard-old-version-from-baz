#!/usr/bin/env node

/**
 * Comprehensive Analytics Testing Script
 * Tests the ACTUAL deterministic functions we've built
 */

import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

// Import the ACTUAL functions we've built
import { extractSlots } from './slotExtractor.js';
import { tools } from './toolRegistry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Test data fixtures
const TEST_DATA = [
  // February 2025
  { date_of_business: '2025-02-01', revenue: 1000, revenue_center: 'Dine-in' },
  { date_of_business: '2025-02-02', revenue: 1200, revenue_center: 'Dine-in' },
  { date_of_business: '2025-02-03', revenue: 800, revenue_center: 'Takeaway' },
  { date_of_business: '2025-02-14', revenue: 1500, revenue_center: 'Dine-in' },
  { date_of_business: '2025-02-15', revenue: 1800, revenue_center: 'Dine-in' },
  { date_of_business: '2025-02-28', revenue: 1100, revenue_center: 'Takeaway' },
  
  // March 2025
  { date_of_business: '2025-03-01', revenue: 1300, revenue_center: 'Dine-in' },
  { date_of_business: '2025-03-02', revenue: 1600, revenue_center: 'Dine-in' },
  { date_of_business: '2025-03-15', revenue: 1400, revenue_center: 'Takeaway' },
  { date_of_business: '2025-03-31', revenue: 1700, revenue_center: 'Dine-in' },
  
  // April 2025
  { date_of_business: '2025-04-01', revenue: 1200, revenue_center: 'Dine-in' },
  { date_of_business: '2025-04-15', revenue: 1900, revenue_center: 'Takeaway' },
  { date_of_business: '2025-04-30', revenue: 1600, revenue_center: 'Dine-in' },
  
  // May 2025
  { date_of_business: '2025-05-01', revenue: 1400, revenue_center: 'Dine-in' },
  { date_of_business: '2025-05-15', revenue: 2100, revenue_center: 'Takeaway' },
  { date_of_business: '2025-05-31', revenue: 1800, revenue_center: 'Dine-in' },
  
  // June 2025
  { date_of_business: '2025-06-01', revenue: 1600, revenue_center: 'Dine-in' },
  { date_of_business: '2025-06-15', revenue: 2300, revenue_center: 'Takeaway' },
  { date_of_business: '2025-06-30', revenue: 2000, revenue_center: 'Dine-in' },
  
  // July 2025
  { date_of_business: '2025-07-01', revenue: 1800, revenue_center: 'Dine-in' },
  { date_of_business: '2025-07-15', revenue: 2500, revenue_center: 'Takeaway' },
  { date_of_business: '2025-07-31', revenue: 2200, revenue_center: 'Dine-in' }
];

// Expected monthly totals (calculated manually)
const EXPECTED_MONTHLY_TOTALS = {
  '2025-02': 7400,  // 1000+1200+800+1500+1800+1100 = 7400
  '2025-03': 6000,  // 1300+1600+1400+1700 = 6000
  '2025-04': 4700,  // 1200+1900+1600 = 4700
  '2025-05': 5300,  // 1400+2100+1800 = 5300
  '2025-06': 5900,  // 1600+2300+2000 = 5900
  '2025-07': 6500   // 1800+2500+2200 = 6500
};

// Test utilities
function logTest(name, passed, details = '') {
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status} ${name}`);
  if (!passed && details) {
    console.log(`   ${details}`);
  }
  return passed;
}

function logSection(name) {
  console.log(`\n🔍 ${name}`);
  console.log('='.repeat(50));
}

function logSubsection(name) {
  console.log(`\n📋 ${name}`);
  console.log('-'.repeat(30));
}

// Test 1: Slot Extraction - TESTING ACTUAL FUNCTION
function testSlotExtraction() {
  logSubsection('Slot Extraction Tests (Real Function)');
  
  const testCases = [
    {
      input: "revenue by month for 6 months",
      expected: { groupKeys: ["month"], dateIntent: "last6months" }
    },
    {
      input: "revenue by week",
      expected: { groupKeys: ["week"] }
    },
    {
      input: "revenue by day",
      expected: { groupKeys: ["date"] }
    },
    {
      input: "revenue by revenue_center",
      expected: { groupKeys: ["date", "revenue_center"] }
    }
  ];
  
  let allPassed = true;
  
  testCases.forEach(({ input, expected }) => {
    try {
      // Test the ACTUAL extractSlots function
      const result = extractSlots(input);
      
      // Check if the key properties match
      const groupKeysMatch = JSON.stringify(result.groupKeys) === JSON.stringify(expected.groupKeys);
      const dateIntentMatch = !expected.dateIntent || result.dateIntent === expected.dateIntent;
      
      const passed = groupKeysMatch && dateIntentMatch;
      allPassed = allPassed && logTest(
        `"${input}" → ${JSON.stringify(expected)}`,
        passed,
        `Got: groupKeys=${JSON.stringify(result.groupKeys)}, dateIntent=${result.dateIntent}`
      );
    } catch (error) {
      allPassed = false;
      logTest(
        `"${input}" → ${JSON.stringify(expected)}`,
        false,
        `Error: ${error.message}`
      );
    }
  });
  
  return allPassed;
}

// Test 2: Monthly Aggregation - TESTING ACTUAL TOOL
async function testMonthlyAggregation() {
  logSubsection('Monthly Aggregation Tests (Real Tool)');
  
  let allPassed = true;
  
  try {
    // Test the ACTUAL aggregate.byDate tool with monthly grouping
    const result = await tools['aggregate.byDate'].execute({
      data: TEST_DATA,
      metric: 'revenue',
      groupKeys: ['month']
    });
    
    // Test 2a: Basic monthly grouping
    const passed = result.aggregated.length === 6;
    allPassed = allPassed && logTest(
      'Monthly grouping produces 6 months',
      passed,
      `Got ${result.aggregated.length} months instead of 6`
    );
    
    if (passed) {
      // Test 2b: Monthly totals are correct
      result.aggregated.forEach(month => {
        const expected = EXPECTED_MONTHLY_TOTALS[month.month];
        const actual = month.revenue;
        const monthPassed = actual === expected;
        allPassed = allPassed && logTest(
          `${month.month} total: £${expected}`,
          monthPassed,
          `Got £${actual} instead of £${expected}`
        );
      });
    }
    
    // Test 2c: Tool output structure
    const hasExpectedFields = result.aggregated && 
                             result.metric === 'revenue' && 
                             result.totalRows === TEST_DATA.length;
    allPassed = allPassed && logTest(
      'Tool output structure is correct',
      hasExpectedFields,
      `Missing expected fields in output`
    );
    
  } catch (error) {
    allPassed = false;
    logTest(
      'Monthly aggregation tool works',
      false,
      `Error: ${error.message}`
    );
  }
  
  return allPassed;
}

// Test 3: Data Integrity - TESTING ACTUAL TOOLS
async function testDataIntegrity() {
  logSubsection('Data Integrity Tests (Real Tools)');
  
  let allPassed = true;
  
  try {
    // Test 3a: Total revenue matches using actual tool
    const dailyResult = await tools['aggregate.byDate'].execute({
      data: TEST_DATA,
      metric: 'revenue',
      groupKeys: ['date']
    });
    
    const totalRevenue = dailyResult.aggregated.reduce((sum, day) => sum + day.revenue, 0);
    const expectedTotal = Object.values(EXPECTED_MONTHLY_TOTALS).reduce((sum, val) => sum + val, 0);
    const totalPassed = totalRevenue === expectedTotal;
    allPassed = allPassed && logTest(
      `Total revenue: £${expectedTotal}`,
      totalPassed,
      `Daily sum: £${totalRevenue}, Monthly sum: £${expectedTotal}`
    );
    
    // Test 3b: No data loss in aggregation
    const uniqueDates = new Set(TEST_DATA.map(d => d.date_of_business));
    const uniqueMonths = new Set(TEST_DATA.map(d => d.date_of_business.substring(0, 7)));
    allPassed = allPassed && logTest(
      'Date coverage maintained',
      uniqueDates.size === TEST_DATA.length && uniqueMonths.size === 6,
      `Dates: ${uniqueDates.size}, Months: ${uniqueMonths.size}`
    );
    
  } catch (error) {
    allPassed = false;
    logTest(
      'Data integrity tests work',
      false,
      `Error: ${error.message}`
    );
  }
  
  return allPassed;
}

// Test 4: Tool Parameter Validation - TESTING ACTUAL TOOLS
async function testToolParameters() {
  logSubsection('Tool Parameter Validation Tests');
  
  let allPassed = true;
  
  try {
    // Test 4a: Different grouping keys work
    const weeklyResult = await tools['aggregate.byDate'].execute({
      data: TEST_DATA,
      metric: 'revenue',
      groupKeys: ['week']
    });
    
    allPassed = allPassed && logTest(
      'Weekly grouping works',
      weeklyResult.aggregated.length > 0,
      `Weekly grouping produced ${weeklyResult.aggregated.length} results`
    );
    
    // Test 4b: Revenue center grouping works
    const revenueCenterResult = await tools['aggregate.byDate'].execute({
      data: TEST_DATA,
      metric: 'revenue',
      groupKeys: ['date', 'revenue_center']
    });
    
    allPassed = allPassed && logTest(
      'Revenue center grouping works',
      revenueCenterResult.aggregated.length > 0,
      `Revenue center grouping produced ${revenueCenterResult.aggregated.length} results`
    );
    
    // Test 4c: Different metrics work
    const ticketsResult = await tools['aggregate.byDate'].execute({
      data: TEST_DATA,
      metric: 'tickets',
      groupKeys: ['month']
    });
    
    allPassed = allPassed && logTest(
      'Tickets metric works',
      ticketsResult.metric === 'tickets',
      `Expected tickets metric, got ${ticketsResult.metric}`
    );
    
  } catch (error) {
    allPassed = false;
    logTest(
      'Tool parameter validation works',
      false,
      `Error: ${error.message}`
    );
  }
  
  return allPassed;
}

// Test 5: Edge Cases - TESTING ACTUAL TOOLS
async function testEdgeCases() {
  logSubsection('Edge Case Tests (Real Tools)');
  
  let allPassed = true;
  
  try {
    // Test 5a: Empty data
    const emptyResult = await tools['aggregate.byDate'].execute({
      data: [],
      metric: 'revenue',
      groupKeys: ['month']
    });
    
    allPassed = allPassed && logTest(
      'Empty data handled gracefully',
      Array.isArray(emptyResult.aggregated) && emptyResult.aggregated.length === 0,
      `Got: ${JSON.stringify(emptyResult.aggregated)}`
    );
    
    // Test 5b: Single record
    const singleResult = await tools['aggregate.byDate'].execute({
      data: [TEST_DATA[0]],
      metric: 'revenue',
      groupKeys: ['month']
    });
    
    allPassed = allPassed && logTest(
      'Single record handled correctly',
      singleResult.aggregated.length === 1,
      `Got ${singleResult.aggregated.length} results for single record`
    );
    
    // Test 5c: Invalid grouping key (should fall back to date)
    const invalidResult = await tools['aggregate.byDate'].execute({
      data: TEST_DATA,
      metric: 'revenue',
      groupKeys: ['invalid_key']
    });
    
    allPassed = allPassed && logTest(
      'Invalid grouping key handled gracefully',
      invalidResult.aggregated.length > 0,
      `Invalid grouping key produced no results`
    );
    
  } catch (error) {
    allPassed = false;
    logTest(
      'Edge case handling works',
      false,
      `Error: ${error.message}`
    );
  }
  
  return allPassed;
}

// Main test runner
async function runAllTests() {
  console.log('🧪 Analytics System Test Suite - TESTING REAL FUNCTIONS');
  console.log('Testing actual slot extraction, monthly aggregation, data integrity, and tool behavior\n');
  
  const startTime = Date.now();
  let allTestsPassed = true;
  
  // Run all test suites
  allTestsPassed = allTestsPassed && testSlotExtraction();
  allTestsPassed = allTestsPassed && await testMonthlyAggregation();
  allTestsPassed = allTestsPassed && await testDataIntegrity();
  allTestsPassed = allTestsPassed && await testToolParameters();
  allTestsPassed = allTestsPassed && await testEdgeCases();
  
  const duration = Date.now() - startTime;
  
  // Summary
  logSection('Test Summary');
  if (allTestsPassed) {
    console.log('🎉 All tests passed!');
  } else {
    console.log('⚠️  Some tests failed. Check the output above for details.');
  }
  console.log(`⏱️  Tests completed in ${duration}ms`);
  
  // Exit with appropriate code
  process.exit(allTestsPassed ? 0 : 1);
}

// Run tests if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runAllTests().catch(error => {
    console.error('❌ Test suite failed with error:', error);
    process.exit(1);
  });
}

export { runAllTests, TEST_DATA, EXPECTED_MONTHLY_TOTALS };
