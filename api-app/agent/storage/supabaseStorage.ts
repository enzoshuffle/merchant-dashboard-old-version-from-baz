import { createClient } from '@supabase/supabase-js';
import { IConversationStorage } from './interface';
import { ConversationEntry } from '../tenzoAgent';

export class SupabaseConversationStorage implements IConversationStorage {
  private supabase;

  constructor() {
    const url = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
    
    console.log('🔍 SupabaseStorage constructor - Environment variables:');
    console.log('SUPABASE_URL:', url ? `${url.substring(0, 20)}...` : 'undefined');
    console.log('SUPABASE_SERVICE_ROLE_KEY:', serviceKey ? `${serviceKey.substring(0, 20)}...` : 'undefined');
    
    if (!url || !serviceKey) {
      throw new Error('Missing Supabase environment variables: SUPABASE_URL or SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY');
    }
    
    this.supabase = createClient(url, serviceKey);
  }

  async loadContext(): Promise<ConversationEntry[]> {
    try {
      const { data, error } = await this.supabase
        .from('conversations')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(100); // Keep last 100 conversations
      
      if (error) {
        console.error('Supabase error loading context:', error);
        return [];
      }
      
      // Map flat database columns back to nested ConversationEntry structure
      return (data || []).map(row => ({
        timestamp: row.timestamp,
        merchantId: row.merchant_id,
        prompt: row.prompt,
        query: {
          intent: row.query_intent,
          timeRange: row.query_time_range,
          entities: row.query_entities || [],
          metrics: row.query_metrics || []
        },
        execution: {
          tools: row.execution_tools || [],
          dataFlow: row.execution_data_flow || [],
          keyResults: row.execution_key_results || []
        },
        tags: row.tags || []
      }));
    } catch (error) {
      console.error('Error loading context from Supabase:', error);
      return [];
    }
  }

  async saveContext(context: ConversationEntry[]): Promise<void> {
    try {
      // Keep only the most recent entries
      const recentContext = context.slice(-100);
      
      // Clear existing data and insert new
      const { error: deleteError } = await this.supabase
        .from('conversations')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all
      
      if (deleteError) {
        console.error('Error clearing context:', deleteError);
        return;
      }
      
      if (recentContext.length > 0) {
        const { error: insertError } = await this.supabase
          .from('conversations')
          .insert(recentContext);
        
        if (insertError) {
          console.error('Error inserting context:', insertError);
        }
      }
    } catch (error) {
      console.error('Error saving context to Supabase:', error);
    }
  }

  async addEntry(entry: ConversationEntry): Promise<void> {
    try {
      // Flatten the nested ConversationEntry structure to match database columns
      const flatEntry = {
        merchant_id: entry.merchantId,
        timestamp: entry.timestamp,
        prompt: entry.prompt,
        query_intent: entry.query.intent,
        query_time_range: entry.query.timeRange,
        query_entities: entry.query.entities,
        query_metrics: entry.query.metrics,
        execution_tools: entry.execution.tools,
        execution_data_flow: entry.execution.dataFlow,
        execution_key_results: entry.execution.keyResults,
        tags: entry.tags
      };

      console.log('🔍 Storing conversation entry:', JSON.stringify(flatEntry, null, 2));

      const { error } = await this.supabase
        .from('conversations')
        .insert(flatEntry);
      
      if (error) {
        console.error('❌ Error adding conversation entry:', error);
      } else {
        console.log('✅ Successfully stored conversation entry');
      }
    } catch (error) {
      console.error('❌ Error adding entry to Supabase:', error);
    }
  }

  async findRelevantContext(
    currentQuery: string, 
    merchantId: string
  ): Promise<ConversationEntry[]> {
    try {
      console.log(`🔍 Finding relevant context for: "${currentQuery}" (merchant: ${merchantId})`);
      
      // Simple approach: get last 5 conversations for this merchant
      const { data, error } = await this.supabase
        .from('conversations')
        .select('*')
        .eq('merchant_id', merchantId)
        .order('timestamp', { ascending: false })
        .limit(5);
      
      if (error) {
        console.error('❌ Supabase error finding relevant context:', error);
        return [];
      }
      
      console.log(`📊 Found ${data?.length || 0} conversation entries in database`);
      
      // Map flat database columns back to nested ConversationEntry structure
      const mappedEntries = (data || []).map(row => ({
        timestamp: row.timestamp,
        merchantId: row.merchant_id,
        prompt: row.prompt,
        query: {
          intent: row.query_intent,
          timeRange: row.query_time_range,
          entities: row.query_entities || [],
          metrics: row.query_metrics || []
        },
        execution: {
          tools: row.execution_tools || [],
          dataFlow: row.execution_data_flow || [],
          keyResults: row.execution_key_results || []
        },
        tags: row.tags || []
      }));
      
      console.log(`🔄 Mapped ${mappedEntries.length} entries back to ConversationEntry format`);
      return mappedEntries;
    } catch (error) {
      console.error('❌ Error finding relevant context:', error);
      return [];
    }
  }
}
