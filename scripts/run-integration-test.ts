#!/usr/bin/env npx tsx

// Set up environment for CLI usage
process.env.VITE_USE_CSV_DATA = 'true';
process.env.NODE_ENV = 'cli';

import { runIntegrationTest } from '../src/utils/directDebitTransactionService';
import { program } from 'commander';

program
  .name('integration-test')
  .description('Run integration test to compare GoCardless vs CSV data')
  .version('1.0.0');

program
  .command('test')
  .description('Run integration test for a specific merchant')
  .argument('<merchant>', 'Merchant name to test (e.g., bigger_boat_leisure)')
  .option('-v, --verbose', 'Show detailed output')
  .option('-j, --json', 'Output results as JSON')
  .action(async (merchant: string, options: { verbose?: boolean; json?: boolean }) => {
    try {
      console.log(`🧪 Running integration test for: ${merchant}`);
      console.log('⏳ Loading data...\n');
      
      const result = await runIntegrationTest(merchant);
      
      if (options.json) {
        console.log(JSON.stringify(result, null, 2));
        return;
      }
      
      // Display results
      console.log('📊 INTEGRATION TEST RESULTS');
      console.log('='.repeat(50));
      
      // Summary
      console.log(`\n📈 Summary:`);
      console.log(`  Total Weeks: ${result.summary.totalWeeks}`);
      console.log(`  Matching Weeks: ${result.summary.matchingWeeks}`);
      console.log(`  Discrepant Weeks: ${result.summary.discrepantWeeks}`);
      console.log(`  Average Difference: £${result.summary.averageDifference.toFixed(2)}`);
      
      // Analysis
      if (result.analysis) {
        console.log(`\n🔍 Analysis:`);
        console.log(`  CSV Only Weeks: ${result.analysis.csvOnlyWeeks.length}`);
        console.log(`  GoCardless Only Weeks: ${result.analysis.gocardlessOnlyWeeks.length}`);
        console.log(`  CSV Higher: ${result.analysis.discrepancyPatterns.csvHigher}`);
        console.log(`  GoCardless Higher: ${result.analysis.discrepancyPatterns.gocardlessHigher}`);
        console.log(`  Zero CSV Weeks: ${result.analysis.discrepancyPatterns.zeroCsvWeeks}`);
        console.log(`  Zero GoCardless Weeks: ${result.analysis.discrepancyPatterns.zeroGocardlessWeeks}`);
        
        if (result.analysis.recommendations.length > 0) {
          console.log(`\n💡 Recommendations:`);
          result.analysis.recommendations.forEach((rec, i) => {
            console.log(`  ${i + 1}. ${rec}`);
          });
        }
      }
      
      // Top discrepancies
      if (result.discrepancies.length > 0) {
        console.log(`\n❌ Top Discrepancies:`);
        result.discrepancies.slice(0, 10).forEach((d, i) => {
          console.log(`  ${i + 1}. Week ${d.weekStart}:`);
          console.log(`     Direct Debit: £${d.directDebitTotal.toFixed(2)}`);
          console.log(`     CSV: £${d.csvTotal.toFixed(2)}`);
          console.log(`     Difference: £${d.difference.toFixed(2)} (${d.percentageDiff.toFixed(1)}%)`);
        });
        
        if (result.discrepancies.length > 10) {
          console.log(`  ... and ${result.discrepancies.length - 10} more`);
        }
      }
      
      // Perfect matches
      if (result.matches.length > 0) {
        console.log(`\n✅ Perfect Matches: ${result.matches.length} weeks`);
        if (options.verbose) {
          result.matches.slice(0, 5).forEach((m, i) => {
            console.log(`  ${i + 1}. Week ${m.weekStart}: £${m.directDebitTotal.toFixed(2)}`);
          });
          if (result.matches.length > 5) {
            console.log(`  ... and ${result.matches.length - 5} more`);
          }
        }
      }
      
      // CSV only weeks
      if (result.analysis?.csvOnlyWeeks.length > 0) {
        console.log(`\n📄 CSV Only Weeks:`);
        result.analysis.csvOnlyWeeks.slice(0, 5).forEach((w, i) => {
          console.log(`  ${i + 1}. Week ${w.weekStart}: £${w.csvTotal.toFixed(2)}`);
        });
        if (result.analysis.csvOnlyWeeks.length > 5) {
          console.log(`  ... and ${result.analysis.csvOnlyWeeks.length - 5} more`);
        }
      }
      
      // GoCardless only weeks
      if (result.analysis?.gocardlessOnlyWeeks.length > 0) {
        console.log(`\n💳 GoCardless Only Weeks:`);
        result.analysis.gocardlessOnlyWeeks.slice(0, 5).forEach((w, i) => {
          console.log(`  ${i + 1}. Week ${w.weekStart}: £${w.directDebitTotal.toFixed(2)}`);
        });
        if (result.analysis.gocardlessOnlyWeeks.length > 5) {
          console.log(`  ... and ${result.analysis.gocardlessOnlyWeeks.length - 5} more`);
        }
      }
      
      console.log(`\n🎯 Overall Result: ${result.success ? '✅ PASS' : '❌ FAIL'}`);
      
    } catch (error) {
      console.error('❌ Error running integration test:', error);
      process.exit(1);
    }
  });

program
  .command('list-merchants')
  .description('List available merchants')
  .action(async () => {
    try {
      const fs = await import('fs');
      const data = JSON.parse(fs.readFileSync('public/data/clean_entity_mappings.json', 'utf8'));
      const mappings = data.entityMappings;
      
      console.log('📋 Available Merchants:');
      console.log('='.repeat(30));
      mappings.forEach((mapping: any, i: number) => {
        console.log(`${i + 1}. ${mapping.dashboardMerchant}`);
      });
    } catch (error) {
      console.error('❌ Error listing merchants:', error);
      process.exit(1);
    }
  });

program.parse();
