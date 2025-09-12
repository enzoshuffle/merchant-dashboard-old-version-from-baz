#!/usr/bin/env node

import { createClient } from '@supabase/supabase-js';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from .env.local
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function queryConversations(options = {}) {
  const {
    limit = 50,
    merchantId = null,
    since = null,
    orderBy = 'timestamp',
    orderDirection = 'desc'
  } = options;

  try {
    console.log('🔍 Querying conversations from Supabase...');
    
    let query = supabase
      .from('conversations')
      .select('*')
      .order(orderBy, { ascending: orderDirection === 'asc' })
      .limit(limit);

    // Apply filters
    if (merchantId) {
      query = query.eq('merchant_id', merchantId);
    }
    if (since) {
      query = query.gte('timestamp', since);
    }

    const { data, error } = await query;

    if (error) {
      console.error('❌ Supabase query error:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('❌ Error querying Supabase:', error);
    return null;
  }
}

function formatConversation(conversation) {
  const timestamp = new Date(conversation.timestamp).toLocaleString();
  
  return {
    id: conversation.id,
    timestamp,
    merchantId: conversation.merchant_id,
    prompt: conversation.prompt,
    queryIntent: conversation.query_intent,
    queryTimeRange: conversation.query_time_range,
    queryEntities: conversation.query_entities,
    queryMetrics: conversation.query_metrics,
    executionTools: conversation.execution_tools,
    executionDataFlow: conversation.execution_data_flow,
    executionKeyResults: conversation.execution_key_results,
    tags: conversation.tags
  };
}

function printConversations(conversations) {
  if (!conversations || conversations.length === 0) {
    console.log('📭 No conversations found');
    return;
  }

  console.log(`📊 Found ${conversations.length} conversations:\n`);
  
  conversations.forEach((conversation, index) => {
    const formatted = formatConversation(conversation);
    console.log(`${index + 1}. Conversation ID: ${formatted.id}`);
    console.log(`   Time: ${formatted.timestamp}`);
    console.log(`   Merchant: ${formatted.merchantId}`);
    console.log(`   Prompt: ${formatted.prompt.substring(0, 100)}${formatted.prompt.length > 100 ? '...' : ''}`);
    console.log(`   Intent: ${formatted.queryIntent}`);
    console.log(`   Time Range: ${formatted.queryTimeRange}`);
    console.log(`   Entities: ${formatted.queryEntities?.join(', ') || 'None'}`);
    console.log(`   Metrics: ${formatted.queryMetrics?.join(', ') || 'None'}`);
    console.log(`   Tools: ${formatted.executionTools?.join(', ') || 'None'}`);
    console.log(`   Tags: ${formatted.tags?.join(', ') || 'None'}`);
    console.log('');
  });
}

function printSummary(conversations) {
  if (!conversations || conversations.length === 0) {
    console.log('📭 No conversations to summarize');
    return;
  }

  const summary = {
    total: conversations.length,
    byMerchant: {},
    byIntent: {},
    byTimeRange: {},
    avgPromptLength: 0
  };

  let totalPromptLength = 0;

  conversations.forEach(conversation => {
    // Merchant summary
    summary.byMerchant[conversation.merchant_id] = (summary.byMerchant[conversation.merchant_id] || 0) + 1;
    
    // Intent summary
    summary.byIntent[conversation.query_intent] = (summary.byIntent[conversation.query_intent] || 0) + 1;
    
    // Time range summary
    summary.byTimeRange[conversation.query_time_range] = (summary.byTimeRange[conversation.query_time_range] || 0) + 1;
    
    // Prompt length
    totalPromptLength += conversation.prompt.length;
  });

  summary.avgPromptLength = Math.round(totalPromptLength / conversations.length);

  console.log('📈 Summary:');
  console.log(`   Total Conversations: ${summary.total}`);
  console.log(`   Average Prompt Length: ${summary.avgPromptLength} chars`);
  console.log('');
  
  console.log('📊 By Merchant:');
  Object.entries(summary.byMerchant).forEach(([merchant, count]) => {
    console.log(`   ${merchant}: ${count}`);
  });
  console.log('');
  
  console.log('📊 By Intent:');
  Object.entries(summary.byIntent).forEach(([intent, count]) => {
    console.log(`   ${intent}: ${count}`);
  });
  console.log('');
  
  console.log('📊 By Time Range:');
  Object.entries(summary.byTimeRange).forEach(([timeRange, count]) => {
    console.log(`   ${timeRange}: ${count}`);
  });
}

async function checkForDuplicates(conversations) {
  if (!conversations || conversations.length === 0) {
    console.log('📭 No conversations to check for duplicates');
    return;
  }

  console.log('🔍 Checking for duplicate conversations...');
  
  // Group by prompt and merchant
  const grouped = {};
  const duplicates = [];

  conversations.forEach(conversation => {
    const key = `${conversation.prompt}-${conversation.merchant_id}`;
    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(conversation);
  });

  // Find duplicates
  Object.entries(grouped).forEach(([key, group]) => {
    if (group.length > 1) {
      duplicates.push({
        key,
        count: group.length,
        conversations: group
      });
    }
  });

  if (duplicates.length === 0) {
    console.log('✅ No duplicate conversations found');
    return;
  }

  console.log(`⚠️  Found ${duplicates.length} duplicate groups:`);
  
  duplicates.forEach((duplicate, index) => {
    console.log(`\n${index + 1}. Duplicate Group: ${duplicate.key.substring(0, 50)}...`);
    console.log(`   Count: ${duplicate.count} conversations`);
    console.log(`   Conversations:`);
    
    duplicate.conversations.forEach((conversation, convIndex) => {
      console.log(`     ${convIndex + 1}. ${conversation.id} - ${new Date(conversation.timestamp).toLocaleString()}`);
    });
  });
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'recent';

  console.log('🚀 Supabase Conversations Viewer\n');

  switch (command) {
    case 'recent':
      const recentConversations = await queryConversations({ limit: 20 });
      printConversations(recentConversations);
      break;

    case 'summary':
      const summaryConversations = await queryConversations({ limit: 100 });
      printSummary(summaryConversations);
      break;

    case 'duplicates':
      const duplicateConversations = await queryConversations({ limit: 100 });
      checkForDuplicates(duplicateConversations);
      break;

    case 'merchant':
      const merchantConversations = await queryConversations({ merchantId: args[1], limit: 50 });
      printConversations(merchantConversations);
      break;

    case 'help':
      console.log('Usage: node supabase-logs.js [command] [options]');
      console.log('');
      console.log('Commands:');
      console.log('  recent      - Show recent conversations (default)');
      console.log('  summary     - Show summary statistics');
      console.log('  duplicates  - Check for duplicate conversations');
      console.log('  merchant <id> - Show conversations for specific merchant');
      console.log('  help        - Show this help');
      console.log('');
      console.log('Examples:');
      console.log('  node supabase-logs.js recent');
      console.log('  node supabase-logs.js summary');
      console.log('  node supabase-logs.js duplicates');
      console.log('  node supabase-logs.js merchant merchantaq9b4o');
      break;

    default:
      console.log('❌ Unknown command:', command);
      console.log('Run "node supabase-logs.js help" for usage information');
      process.exit(1);
  }
}

main().catch(console.error);