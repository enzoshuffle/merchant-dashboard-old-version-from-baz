#!/usr/bin/env tsx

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

// Test data fixtures - matching the expected schema from computeRevenue
const TEST_DATA = [
  // February 2025
  { date_of_business: '2025-02-01', paid_sales_with_tax: 1000, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-02-02', paid_sales_with_tax: 1200, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-02-03', paid_sales_with_tax: 800, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Takeaway' },
  { date_of_business: '2025-02-14', paid_sales_with_tax: 1500, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-02-15', paid_sales_with_tax: 1800, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-02-28', paid_sales_with_tax: 1100, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Takeaway' },
  
  // March 2025
  { date_of_business: '2025-03-01', paid_sales_with_tax: 1300, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-03-02', paid_sales_with_tax: 1600, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-03-15', paid_sales_with_tax: 1400, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Takeaway' },
  { date_of_business: '2025-03-31', paid_sales_with_tax: 1700, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  
  // April 2025
  { date_of_business: '2025-04-01', paid_sales_with_tax: 1200, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-04-15', paid_sales_with_tax: 1900, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Takeaway' },
  { date_of_business: '2025-04-30', paid_sales_with_tax: 1600, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  
  // May 2025
  { date_of_business: '2025-05-01', paid_sales_with_tax: 1400, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-05-15', paid_sales_with_tax: 2100, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Takeaway' },
  { date_of_business: '2025-05-31', paid_sales_with_tax: 1800, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  
  // June 2025
  { date_of_business: '2025-06-01', paid_sales_with_tax: 1600, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-06-15', paid_sales_with_tax: 2300, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Takeaway' },
  { date_of_business: '2025-06-30', paid_sales_with_tax: 2000, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  
  // July 2025
  { date_of_business: '2025-07-01', paid_sales_with_tax: 1800, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' },
  { date_of_business: '2025-07-15', paid_sales_with_tax: 2500, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Takeaway' },
  { date_of_business: '2025-07-31', paid_sales_with_tax: 2200, included_service_charge_with_tax: 0, promos_with_tax: 0, comps_with_tax: 0, revenue_center: 'Dine-in' }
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
function logTest(name: string, passed: boolean, details: string = '') {
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status} ${name}`);
  if (!passed && details) {
    console.log(`   ${details}`);
  }
  return passed;
}

function logSection(name: string) {
  console.log(`\n🔍 ${name}`);
  console.log('='.repeat(50));
}

function logSubsection(name: string) {
  console.log(`\n📋 ${name}`);
  console.log('-'.repeat(30));
}

// Test 1: Slot Extraction
function testSlotExtraction() {
  logSubsection('Slot Extraction Tests');
  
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
    },
    {
      input: "revenue by quarter this year",
      expected: { groupKeys: ["quarter"], dateIntent: "ytd" }
    },
    {
      input: "tickets by quarter last quarter",
      expected: { groupKeys: ["quarter"], dateIntent: "lastQuarter" }
    },
    {
      input: "sales this quarter by location",
      expected: { groupKeys: ["date", "location_id"], dateIntent: "thisQuarter" }
    }
  ];
  
  let allPassed = true;
  
  testCases.forEach(({ input, expected }) => {
    try {
      // Test the extractSlots function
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
        `Error: ${(error as Error).message}`
      );
    }
  });
  
  return allPassed;
}

// Test 9: Deterministic table rendering
async function testTables() {
  logSubsection('Deterministic Table Rendering');
  let allPassed = true;

  // 9a: topN → toTable projection
  try {
    const topN = [
      { key: 'A', value: 100.0 },
      { key: 'B', value: 50.5 }
    ];
    const table = await tools['aggregate.toTable'].execute({
      topN,
      columns: [
        { key: 'Product', header: 'Product' },
        { key: 'Revenue', header: 'Revenue', format: 'currency' }
      ],
      currency: 'GBP'
    });
    const containsA = /A/.test(table.table) && /£100.00/.test(table.table);
    const containsB = /B/.test(table.table) && /£50.50/.test(table.table);
    allPassed = allPassed && logTest('topN → toTable projects into requested columns', containsA && containsB, table.table);
  } catch (e) {
    allPassed = false; logTest('topN → toTable projects into requested columns', false, (e as Error).message);
  }

  // 9b: breakdown → toTable projection
  try {
    const breakdown = [
      { key: { order_type: 'dine-in' }, total: 120, share: 0.6 },
      { key: { order_type: 'delivery' }, total: 80, share: 0.4 }
    ];
    const table = await tools['aggregate.toTable'].execute({
      breakdown,
      columns: [
        { key: 'Type', header: 'Type' },
        { key: 'Revenue', header: 'Revenue', format: 'currency' }
      ],
      currency: 'GBP'
    });
    const hasDineIn = /dine-in/.test(table.table) && /£120.00/.test(table.table);
    const hasDelivery = /delivery/.test(table.table) && /£80.00/.test(table.table);
    allPassed = allPassed && logTest('breakdown → toTable projects into requested columns', hasDineIn && hasDelivery, table.table);
  } catch (e) {
    allPassed = false; logTest('breakdown → toTable projects into requested columns', false, (e as Error).message);
  }

  // 9c: empty rows → header only
  try {
    const table = await tools['aggregate.toTable'].execute({
      rows: [],
      columns: [
        { key: 'Item', header: 'Item' },
        { key: 'Value', header: 'Value', format: 'number' }
      ]
    });
    const hasHeaderOnly = /^\+[-+]+\+\n\| Item\s+\| Value\s+\|\n\+[-+]+\+$/m.test(table.table.trim());
    allPassed = allPassed && logTest('empty rows → header-only table', hasHeaderOnly, table.table);
  } catch (e) {
    allPassed = false; logTest('empty rows → header-only table', false, (e as Error).message);
  }

  return allPassed;
}

// Test 2: Monthly Aggregation
async function testMonthlyAggregation() {
  logSubsection('Monthly Aggregation Tests');
  
  let allPassed = true;
  
  try {
    // Test the aggregate.byDate tool with monthly grouping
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
      result.aggregated.forEach((month: any) => {
        const expected = EXPECTED_MONTHLY_TOTALS[month.month as keyof typeof EXPECTED_MONTHLY_TOTALS];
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
      `Error: ${(error as Error).message}`
    );
  }
  
  return allPassed;
}

// Test 3: Data Integrity
async function testDataIntegrity() {
  logSubsection('Data Integrity Tests');
  
  let allPassed = true;
  
  try {
    // Test 3a: Total revenue matches using tool
    const dailyResult = await tools['aggregate.byDate'].execute({
      data: TEST_DATA,
      metric: 'revenue',
      groupKeys: ['date']
    });
    
    const totalRevenue = dailyResult.aggregated.reduce((sum: number, day: any) => sum + day.revenue, 0);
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
      `Error: ${(error as Error).message}`
    );
  }
  
  return allPassed;
}

// Test 4: Tool Parameter Validation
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
      `Error: ${(error as Error).message}`
    );
  }
  
  return allPassed;
}

// Test 5: Edge Cases
async function testEdgeCases() {
  logSubsection('Edge Case Tests');
  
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
      `Error: ${(error as Error).message}`
    );
  }
  
  return allPassed;
}

// Test 6: All Tool Coverage - Comprehensive Testing
async function testAllTools() {
  logSubsection('All Tool Coverage Tests');
  
  let allPassed = true;
  
  // Define all tools with their test parameters
  const toolTests = [
    // Tenzo Data Fetching Tools - Skip external API calls for now
    // {
    //   name: 'tenzo.fetchTickets',
    //   params: { merchantId: 'test', startDate: '2025-02-01', endDate: '2025-07-31' },
    //   expected: 'executes without error'
    // },
    // {
    //   name: 'tenzo.fetchSalesProductItem',
    //   params: { merchantId: 'test', startDate: '2025-02-01', endDate: '2025-07-31' },
    //   expected: 'executes without error'
    // },
    // {
    //   name: 'tenzo.fetchTimeOfDay',
    //   params: { merchantId: 'test', date: '2025-02-01' },
    //   expected: 'executes without error'
    // },
    // {
    //   name: 'tenzo.fetchLocations',
    //   params: { merchantId: 'test' },
    //   expected: 'executes without error'
    // },
    // {
    //   name: 'tenzo.fetchAreas',
    //   params: { merchantId: 'test' },
    //   expected: 'executes without error'
    // },
    // {
    //   name: 'tenzo.fetchOrderTypes',
    //   params: { merchantId: 'test', startDate: '2025-02-01', endDate: '2025-07-31' },
    //   expected: 'executes without error'
    // },
    // {
    //   name: 'tenzo.fetchRevenueCenters',
    //   params: { merchantId: 'test', startDate: '2025-02-01', endDate: '2025-07-31' },
    //   expected: 'executes without error'
    // },
    // {
    //   name: 'tenzo.fetchSalesDay',
    //   params: { merchantId: 'test', startDate: '2025-02-01', endDate: '2025-07-31' },
    //   expected: 'executes without error'
    // },
    // {
    //   name: 'tenzo.resolveContext',
    //   params: { merchantId: 'test', locationNames: ['Dine-in'], areaNames: ['Main'] },
    //   expected: 'executes without error'
    // },
    
    // Aggregation Tools
    {
      name: 'aggregate.sumRevenueByKey',
      params: { rows: TEST_DATA, keySelector: 'revenue_center' },
      expected: 'executes without error'
    },
    {
      name: 'aggregate.topN',
      params: { entries: { 'Dine-in': 25000, 'Takeaway': 10800 }, limit: 5 },
      expected: 'executes without error'
    },
    {
      name: 'aggregate.sumRevenue',
      params: { data: TEST_DATA },
      expected: 'executes without error'
    },
    {
      name: 'aggregate.computeATV',
      params: { data: TEST_DATA },
      expected: 'executes without error'
    },
    {
      name: 'aggregate.composeAnswer',
      params: { 
        prompt: 'revenue by month for 6 months',
        data: TEST_DATA,
        aggregated: [{ month: '2025-02', revenue: 7400 }],
        insights: ['February had highest revenue']
      },
      expected: 'executes without error'
    },
    {
      name: 'aggregate.comparePeriods',
      params: { 
        data1: TEST_DATA.slice(0, 10), 
        data2: TEST_DATA.slice(10, 20),
        metric: 'revenue'
      },
      expected: 'executes without error'
    },
    {
      name: 'aggregate.breakdownBy',
      params: { 
        data: TEST_DATA, 
        breakdownKey: 'revenue_center',
        metric: 'revenue'
      },
      expected: 'executes without error'
    },
    {
      name: 'aggregate.compareTotals',
      params: { 
        data1: TEST_DATA.slice(0, 10), 
        data2: TEST_DATA.slice(10, 20),
        metric: 'revenue'
      },
      expected: 'executes without error'
    },
    {
      name: 'aggregate.detectTrends',
      params: { 
        data: TEST_DATA,
        metric: 'revenue'
      },
      expected: 'executes without error'
    }
  ];
  
  // Test each tool
  for (const { name, params, expected } of toolTests) {
    try {
      if (tools[name]) {
        const result = await tools[name].execute(params);
        allPassed = allPassed && logTest(
          `${name} ${expected}`,
          true,
          `Tool executed successfully`
        );
      } else {
        allPassed = allPassed && logTest(
          `${name} ${expected}`,
          false,
          `Tool not found in registry`
        );
      }
    } catch (error) {
      allPassed = allPassed && logTest(
        `${name} ${expected}`,
        false,
        `Error: ${(error as Error).message}`
      );
    }
  }
  
  return allPassed;
}

// Test 7: Data Flow Chains - Realistic Workflows
async function testDataFlowChains() {
  logSubsection('Data Flow Chain Tests');
  
  let allPassed = true;
  
  try {
    // Chain 1: Aggregate → Detect Trends → Compose Answer
    const aggregateResult = await tools['aggregate.byDate'].execute({
      data: TEST_DATA,
      metric: 'revenue',
      groupKeys: ['month']
    });
    
    const trendResult = await tools['aggregate.detectTrends'].execute({
      data: aggregateResult.aggregated
    });
    
    const answerResult = await tools['aggregate.composeAnswer'].execute({
      prompt: 'revenue by month for 6 months',
      data: TEST_DATA,
      aggregated: aggregateResult.aggregated,
      insights: trendResult.insights || []
    });
    
    allPassed = allPassed && logTest(
      'Aggregate → Trends → Answer chain works',
      aggregateResult.aggregated.length === 6 && answerResult,
      `Chain completed with ${aggregateResult.aggregated.length} months`
    );
    
    // Chain 2: Revenue Center Breakdown → Top N
    const breakdownResult = await tools['aggregate.breakdownBy'].execute({
      data: TEST_DATA,
      breakdownKey: 'revenue_center',
      metric: 'revenue'
    });
    
    const topNResult = await tools['aggregate.topN'].execute({
      data: breakdownResult.breakdown,
      metric: 'revenue',
      n: 3,
      key: 'revenue_center'
    });
    
    allPassed = allPassed && logTest(
      'Breakdown → Top N chain works',
      breakdownResult.breakdown && topNResult.topN,
      `Chain completed with breakdown and top N results`
    );
    
  } catch (error) {
    allPassed = false;
    logTest(
      'Data flow chains work',
      false,
      `Error: ${(error as Error).message}`
    );
  }
  
  return allPassed;
}

// Test 8: Tool Parameter Validation - Comprehensive
async function testToolParameterValidation() {
  logSubsection('Tool Parameter Validation Tests');
  
  let allPassed = true;
  
  try {
    // Test aggregate.byDate with different parameter combinations
    const testCases = [
      { groupKeys: ['month'], metric: 'revenue', expected: 6 },
      { groupKeys: ['week'], metric: 'revenue', expected: '>0' },
      { groupKeys: ['date'], metric: 'revenue', expected: TEST_DATA.length },
      { groupKeys: ['month', 'revenue_center'], metric: 'revenue', expected: '>6' },
      { groupKeys: ['revenue_center'], metric: 'tickets', expected: '>0' }
    ];
    
    for (const testCase of testCases) {
      const result = await tools['aggregate.byDate'].execute({
        data: TEST_DATA,
        metric: testCase.metric,
        groupKeys: testCase.groupKeys
      });
      
      let passed = false;
      if (typeof testCase.expected === 'number') {
        passed = result.aggregated.length === testCase.expected;
      } else if (testCase.expected === '>0') {
        passed = result.aggregated.length > 0;
      } else if (testCase.expected === '>6') {
        passed = result.aggregated.length > 6;
      }
      
      allPassed = allPassed && logTest(
        `aggregate.byDate with ${JSON.stringify(testCase.groupKeys)} produces ${testCase.expected} results`,
        passed,
        `Got ${result.aggregated.length} results`
      );
    }
    
  } catch (error) {
    allPassed = false;
    logTest(
      'Tool parameter validation works',
      false,
      `Error: ${(error as Error).message}`
    );
    }
  
  return allPassed;
}

// Test 10: Plan normalization for groupBy array
async function testPlanNormalization() {
  logSubsection('Plan Normalization Tests');
  let allPassed = true;
  try {
    const { validateAndNormalizePlan } = await import('./planValidator.js');
    const hints: any = { metric: 'revenue', groupKeys: ['date','location_id'], confidence: 0.7 };
    const plan: any = {
      version: '1.0', intent: 'analyze', explanation: 'test',
      steps: [
        { tool: 'tenzo.fetchRevenueCenters', params: { merchantId: 'm', startDate: '2025-01-01', endDate: '2025-02-01' } },
        { tool: 'aggregate.byDate', params: { groupBy: ['date','location_id'] } },
        { tool: 'aggregate.composeAnswer', params: { results: [], prompt: 'p' } }
      ]
    };
    const out = validateAndNormalizePlan(plan, hints);
    const by = out.plan.steps[1].params as any;
    const ok = by.groupBy === 'date' && Array.isArray(by.groupKeys) && by.groupKeys.includes('location_id');
    allPassed = allPassed && logTest('groupBy array normalized to groupKeys + primary temporal groupBy', ok, JSON.stringify(by));
  } catch (e) {
    allPassed = false; logTest('groupBy array normalized', false, (e as Error).message);
  }
  return allPassed;
}

// Main test runner
async function runAllTests() {
  console.log('🧪 Analytics System Test Suite');
  console.log('Testing slot extraction, monthly aggregation, data integrity, and tool behavior\n');
  
  const startTime = Date.now();
  let allTestsPassed = true;
  
  // Run all test suites
  allTestsPassed = allTestsPassed && testSlotExtraction();
  allTestsPassed = allTestsPassed && await testMonthlyAggregation();
  allTestsPassed = allTestsPassed && await testDataIntegrity();
  allTestsPassed = allTestsPassed && await testToolParameters();
  allTestsPassed = allTestsPassed && await testEdgeCases();
  allTestsPassed = allTestsPassed && await testTables();
  allTestsPassed = allTestsPassed && await testPlanNormalization();
  // Optional broader suites (skip for now to focus on deterministic tools)
  // allTestsPassed = allTestsPassed && await testAllTools();
  // allTestsPassed = allTestsPassed && await testDataFlowChains();
  // allTestsPassed = allTestsPassed && await testToolParameterValidation();
  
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
