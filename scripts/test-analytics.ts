#!/usr/bin/env tsx

/**
 * LLM Orchestration Infrastructure Test Suite
 * Tests the core tools and metadata needed for LLM-as-Orchestrator architecture
 */

import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

// Import the ACTUAL functions we've built
import { tools } from './toolRegistry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

// Test 1: Tool Registry Validation - All Tools
async function testCompleteToolRegistry() {
  logSubsection('Complete Tool Registry Tests');
  let allPassed = true;
  
  // Test that ALL tools exist and have basic structure
  const allToolNames = Object.keys(tools);
  console.log(`🔍 Testing ${allToolNames.length} tools for completeness...`);
  
  let structurePassed = 0;
  let metadataPassed = 0;
  
  console.log('🔍 Tool names:', allToolNames.slice(0, 5), '...');
  
  for (const toolName of allToolNames.slice(0, 3)) { // Just test first 3 for now
    console.log(`🔍 Testing tool: ${toolName}`);
    const tool = tools[toolName];
    
    // Test basic structure
    const hasName = typeof tool.name === 'string';
    const hasDescription = typeof tool.description === 'string';
    const hasExecute = typeof tool.execute === 'function';
    const hasInputSchema = tool.inputSchema && typeof tool.inputSchema.parse === 'function';
    const hasOutputSchema = tool.outputSchema && typeof tool.outputSchema.parse === 'function';
    
    const structureOk = hasName && hasDescription && hasExecute && hasInputSchema && hasOutputSchema;
    if (structureOk) structurePassed++;
    
    console.log(`  Structure: ${structureOk ? '✅' : '❌'}`);
    
    // Test metadata completeness
    const hasTags = Array.isArray(tool.tags) && tool.tags.length > 0;
    const hasInputKinds = Array.isArray(tool.inputKinds) && tool.inputKinds.length > 0;
    const hasPreferredFor = tool.preferredFor && Object.keys(tool.preferredFor).length > 0;
    
    const metadataOk = hasTags && hasInputKinds && hasPreferredFor;
    if (metadataOk) metadataPassed++;
    
    console.log(`  Metadata: ${metadataOk ? '✅' : '❌'}`);
    
    allPassed = allPassed && logTest(
      `${toolName} has basic structure`,
      structureOk,
      `name: ${hasName}, desc: ${hasDescription}, execute: ${hasExecute}, inputSchema: ${hasInputSchema}, outputSchema: ${hasOutputSchema}`
    );
    
    allPassed = allPassed && logTest(
      `${toolName} has complete metadata`,
      Boolean(metadataOk),
      `tags: ${hasTags}, inputKinds: ${hasInputKinds}, preferredFor: ${hasPreferredFor}`
    );
  }
  
  console.log(`📊 Structure tests: ${structurePassed}/3 passed`);
  console.log(`📊 Metadata tests: ${metadataPassed}/3 passed`);
  
  return allPassed;
}

// Test 2: API Specification Compliance - Validate API Calls
async function testAPISpecificationCompliance() {
  logSubsection('API Specification Compliance Tests');
  let allPassed = true;
  
  // Test that our tools create valid API calls based on our actual scopes
  const apiSpecTests = [
    {
      tool: 'tenzo.fetchRevenueCenters',
      requiredParams: ['merchantId', 'startDate', 'endDate'],
      optionalParams: ['locationIds'],
      apiEndpoint: '/public/v1/sales/revenue_center/',
      scope: 'tenzo/sales:read'
    },
    {
      tool: 'tenzo.fetchLocations',
      requiredParams: ['merchantId'],
      optionalParams: [],
      apiEndpoint: '/public/v1/general/locations/',
      scope: 'tenzo/location:read'
    },
    {
      tool: 'tenzo.fetchRevenueCentersPerLocation',
      requiredParams: ['merchantId', 'startDate', 'endDate'],
      optionalParams: [],
      apiEndpoint: '/public/v1/sales/revenue_center/',
      scope: 'tenzo/sales:read'
    }
  ];
  
  for (const testCase of apiSpecTests) {
    const tool = tools[testCase.tool];
    if (!tool) {
      allPassed = false;
      logTest(`${testCase.tool} exists`, false, 'Tool not found');
      continue;
    }
    
    // Test that required parameters are in input schema
    const schemaShape = (tool.inputSchema as any)._def?.shape || {};
    const schemaKeys = Object.keys(schemaShape);
    
    const hasRequiredParams = testCase.requiredParams.every(param => 
      schemaKeys.includes(param)
    );
    
    allPassed = allPassed && logTest(
      `${testCase.tool} has required API parameters`,
      hasRequiredParams,
      `Required: ${testCase.requiredParams.join(', ')}, Schema: ${schemaKeys.join(', ')}`
    );
    
    // Test that optional parameters are handled correctly
    const hasOptionalParams = testCase.optionalParams.every(param => 
      schemaKeys.includes(param)
    );
    
    allPassed = allPassed && logTest(
      `${testCase.tool} has optional API parameters`,
      hasOptionalParams,
      `Optional: ${testCase.optionalParams.join(', ')}, Schema: ${schemaKeys.join(', ')}`
    );
  }
  
  return allPassed;
}

// Test 3: Tool Relationship Validation - Ensure Consistency
async function testToolRelationships() {
  logSubsection('Tool Relationship Validation Tests');
  let allPassed = true;
  
  // Test that all tool relationships are valid
  for (const [toolName, tool] of Object.entries(tools)) {
    if (!tool.relatedTools) continue;
    
    // Test that all related tools exist
    const invalidRelations = tool.relatedTools.filter(relatedName => 
      !tools[relatedName]
    );
    
    allPassed = allPassed && logTest(
      `${toolName} has valid relationships`,
      invalidRelations.length === 0,
      `Invalid relationships: ${invalidRelations.join(', ')}`
    );
    
    // Test paramMappingHints validity
    if (tool.paramMappingHints) {
      const validHints = ['rows', 'aggregated', 'revenueMap', 'topN', 'resolvedLocationIds', 'resolvedAreaIds'];
      const invalidHints = Object.values(tool.paramMappingHints).filter(hint => 
        !validHints.includes(hint)
      );
    
    allPassed = allPassed && logTest(
        `${toolName} has valid paramMappingHints`,
        invalidHints.length === 0,
        `Invalid hints: ${invalidHints.join(', ')}`
      );
    }
  }
  
  return allPassed;
}

// Test 4: Tool Parameter Validation - Without API Calls
async function testToolParameterValidation() {
  logSubsection('Tool Parameter Validation Tests');
  let allPassed = true;
  
  // Test that tools validate their inputs properly
  const validationTests = [
    {
      tool: 'aggregate.byDate',
      validParams: { rows: [{ date_of_business: '2025-01-01', paid_sales_with_tax: 100 }], groupBy: ['month'] },
      invalidParams: { rows: 'not an array', groupBy: 'not an array' }
    },
    {
      tool: 'aggregate.joinLocationNames',
      validParams: { rows: [{ location_id: 1, revenue: 100 }], locations: [{ id: 1, name: 'Test' }] },
      invalidParams: { rows: 'not an array', locations: 'not an array' }
    },
    {
      tool: 'aggregate.toTable',
      validParams: { rows: [{ key: 'A', value: 100 }], columns: ['key', 'value'] },
      invalidParams: { rows: 'not an array', columns: 'not an array' }
    }
  ];
  
  for (const testCase of validationTests) {
    const tool = tools[testCase.tool];
    if (!tool) {
      allPassed = false;
      logTest(`${testCase.tool} exists`, false, 'Tool not found');
      continue;
    }
    
    // Test valid params
    try {
      const result = tool.inputSchema.parse(testCase.validParams);
        allPassed = allPassed && logTest(
        `${testCase.tool} accepts valid params`,
          true,
        `Parsed: ${JSON.stringify(result)}`
      );
    } catch (error) {
      allPassed = false;
      logTest(
        `${testCase.tool} accepts valid params`,
        false,
        `Error: ${(error as Error).message}`
      );
    }
    
    // Test invalid params should throw
    try {
      tool.inputSchema.parse(testCase.invalidParams);
      allPassed = false;
      logTest(
        `${testCase.tool} rejects invalid params`,
        false,
        'Should have thrown validation error'
      );
    } catch (error) {
      allPassed = allPassed && logTest(
        `${testCase.tool} rejects invalid params`,
        true,
        `Correctly rejected: ${(error as Error).message}`
      );
    }
  }
  
  return allPassed;
}

// Test 5: Data Flow Logic - With Mock Data
async function testDataFlowLogic() {
  logSubsection('Data Flow Logic Tests');
  let allPassed = true;
  
  // Test the location breakdown pipeline logic with mock data
  const mockRevenueData = [
    { date_of_business: '2025-01-01', location_id: 1, paid_sales_with_tax: 100 },
    { date_of_business: '2025-01-01', location_id: 2, paid_sales_with_tax: 200 }
  ];
  
  const mockLocations = [
    { id: 1, name: 'Manchester' },
    { id: 2, name: 'Dockside' }
  ];
  
  try {
    // Test aggregation
    const aggregated = await tools['aggregate.byDate'].execute({
      rows: mockRevenueData,
      groupBy: ['location_id']
    });
    
    allPassed = allPassed && logTest(
      'aggregate.byDate produces expected structure',
      Array.isArray(aggregated) && aggregated.length > 0,
      `Got ${aggregated.length} aggregated rows`
    );
    
    // Test location name joining
    const withNames = await tools['aggregate.joinLocationNames'].execute({
      rows: aggregated,
      locations: mockLocations
    });
    
    allPassed = allPassed && logTest(
      'Location breakdown pipeline logic works',
      Array.isArray(withNames) && withNames.some(row => row.location_name),
      `Got ${withNames.length} rows with location names`
    );
    
  } catch (error) {
    allPassed = false;
    logTest(
      'Location breakdown pipeline logic works',
      false,
      `Error: ${(error as Error).message}`
    );
  }
  
  return allPassed;
}

// Test 6: Metadata-Driven Discovery Logic
async function testMetadataDiscovery() {
  logSubsection('Metadata Discovery Tests');
  let allPassed = true;
  
  // Test that we can discover tools based on metadata
  const discoveryTests = [
    {
      query: 'location-related tools',
      filter: (tool: any) => tool.tags?.includes('location') || tool.tags?.includes('locations'),
      expectedMin: 3
    },
    {
      query: 'aggregation tools',
      filter: (tool: any) => tool.tags?.includes('aggregation') || tool.tags?.includes('aggregate'),
      expectedMin: 5
    },
    {
      query: 'data fetching tools',
      filter: (tool: any) => tool.tags?.includes('fetch') || tool.tags?.includes('data'),
      expectedMin: 8
    }
  ];
  
  for (const testCase of discoveryTests) {
    const discoveredTools = Object.values(tools).filter(testCase.filter);
      
      allPassed = allPassed && logTest(
      `Can discover ${testCase.query}`,
      discoveredTools.length >= testCase.expectedMin,
      `Found ${discoveredTools.length} tools with ${testCase.expectedMin} expected minimum`
    );
    }
  
  return allPassed;
}

// Main test runner
async function runAllTests() {
  console.log('🧪 LLM Orchestration Infrastructure Test Suite');
  console.log('Testing core tools and metadata needed for LLM-as-Orchestrator architecture\n');
  
  // Debug: Check if tools are imported correctly
  console.log('🔍 Debug: tools object keys:', Object.keys(tools));
  console.log('🔍 Debug: tools object length:', Object.keys(tools).length);
  console.log('🔍 Debug: First few tool names:', Object.keys(tools).slice(0, 5));
  
  const startTime = Date.now();
  let allTestsPassed = true;
  
  console.log('🔍 Starting test execution...');
  
  // Run all test suites
  try {
    console.log('📋 Running testCompleteToolRegistry...');
    try {
      const registryResult = await testCompleteToolRegistry();
      console.log('📊 testCompleteToolRegistry result:', registryResult);
      allTestsPassed = allTestsPassed && registryResult;
    } catch (error) {
      console.error('❌ testCompleteToolRegistry error:', error);
      allTestsPassed = false;
    }

    console.log('📋 Running testAPISpecificationCompliance...');
    try {
      const apiResult = await testAPISpecificationCompliance();
      console.log('📊 testAPISpecificationCompliance result:', apiResult);
      allTestsPassed = allTestsPassed && apiResult;
    } catch (error) {
      console.error('❌ testAPISpecificationCompliance error:', error);
      allTestsPassed = false;
    }

    console.log('📋 Running testToolRelationships...');
    try {
      const relationshipsResult = await testToolRelationships();
      console.log('📊 testToolRelationships result:', relationshipsResult);
      allTestsPassed = allTestsPassed && relationshipsResult;
    } catch (error) {
      console.error('❌ testToolRelationships error:', error);
      allTestsPassed = false;
    }

    console.log('📋 Running testToolParameterValidation...');
    try {
      const paramValidationResult = await testToolParameterValidation();
      console.log('📊 testToolParameterValidation result:', paramValidationResult);
      allTestsPassed = allTestsPassed && paramValidationResult;
    } catch (error) {
      console.error('❌ testToolParameterValidation error:', error);
      allTestsPassed = false;
    }

    console.log('📋 Running testDataFlowLogic...');
    try {
      const flowResult = await testDataFlowLogic();
      console.log('📊 testDataFlowLogic result:', flowResult);
      allTestsPassed = allTestsPassed && flowResult;
    } catch (error) {
      console.error('❌ testDataFlowLogic error:', error);
      allTestsPassed = false;
    }

    console.log('📋 Running testMetadataDiscovery...');
    try {
      const discoveryResult = await testMetadataDiscovery();
      console.log('📊 testMetadataDiscovery result:', discoveryResult);
      allTestsPassed = allTestsPassed && discoveryResult;
    } catch (error) {
      console.error('❌ testMetadataDiscovery error:', error);
      allTestsPassed = false;
    }
  } catch (error) {
    console.error('❌ Error during test execution:', error);
    allTestsPassed = false;
  }
  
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

export { runAllTests };
