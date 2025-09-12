import { VercelRequest, VercelResponse } from '@vercel/node';
import { TenzoSlackBot } from './bot';
import { BotConfig } from './types';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const debug: any = {
    timestamp: new Date().toISOString(),
    environment: {},
    initialization: {},
    errors: []
  };

  try {
    // Check environment variables
    debug.environment = {
      SUPABASE_URL: process.env.SUPABASE_URL ? `${process.env.SUPABASE_URL.substring(0, 20)}...` : 'NOT SET',
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ? 'SET' : 'NOT SET',
      SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY ? 'SET' : 'NOT SET',
      TENZO_DEFAULT_MERCHANT: process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o',
      SLACK_BOT_TOKEN: process.env.SLACK_BOT_TOKEN ? 'SET' : 'NOT SET',
      OPENAI_API_KEY: process.env.OPENAI_API_KEY ? 'SET' : 'NOT SET',
      TOKEN_ENCRYPTION_KEY: process.env.TOKEN_ENCRYPTION_KEY ? 'SET' : 'NOT SET',
      TENZO_CLIENT_ID: process.env.TENZO_CLIENT_ID ? 'SET' : 'NOT SET',
      TENZO_CLIENT_SECRET: process.env.TENZO_CLIENT_SECRET ? 'SET' : 'NOT SET'
    };

    // Test Supabase connection
    debug.initialization.supabase = 'Testing...';
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const url = process.env.SUPABASE_URL;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
      
      if (!url || !serviceKey) {
        throw new Error('Missing Supabase environment variables');
      }
      
      const supabase = createClient(url, serviceKey);
      debug.initialization.supabase = '✅ Supabase client created successfully';
    } catch (error) {
      debug.initialization.supabase = `❌ Supabase error: ${error instanceof Error ? error.message : String(error)}`;
      debug.errors.push(`Supabase: ${error instanceof Error ? error.message : String(error)}`);
    }

    // Test SimpleLLMAgent creation
    debug.initialization.agent = 'Testing...';
    try {
      const { SimpleLLMAgent } = await import('../../agent/tenzoAgent');
      const merchantId = process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o';
      const agent = new SimpleLLMAgent(merchantId, true); // Enable debug mode
      debug.initialization.agent = '✅ SimpleLLMAgent created successfully';
    } catch (error) {
      debug.initialization.agent = `❌ Agent error: ${error instanceof Error ? error.message : String(error)}`;
      debug.errors.push(`Agent: ${error instanceof Error ? error.message : String(error)}`);
    }

    // Test TenzoSlackBot creation
    debug.initialization.slackBot = 'Testing...';
    try {
      const botConfig: BotConfig = {
        merchantId: process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o',
        debug: true,
        maxResponseLength: 3000
      };
      
      const bot = new TenzoSlackBot(botConfig);
      const status = bot.getStatus();
      
      if (status.available) {
        debug.initialization.slackBot = '✅ TenzoSlackBot created successfully';
      } else {
        debug.initialization.slackBot = `❌ Bot not available: ${status.error}`;
        debug.errors.push(`SlackBot: ${status.error}`);
      }
    } catch (error) {
      debug.initialization.slackBot = `❌ SlackBot error: ${error instanceof Error ? error.message : String(error)}`;
      debug.errors.push(`SlackBot: ${error instanceof Error ? error.message : String(error)}`);
    }

    // Test a simple agent process
    debug.initialization.agentProcess = 'Testing...';
    try {
      const { SimpleLLMAgent } = await import('../../agent/tenzoAgent');
      const merchantId = process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o';
      const agent = new SimpleLLMAgent(merchantId, true);
      
      // Try a simple process call
      const result = await agent.process('hello');
      debug.initialization.agentProcess = `✅ Agent process successful: ${result.status}`;
    } catch (error) {
      debug.initialization.agentProcess = `❌ Agent process error: ${error instanceof Error ? error.message : String(error)}`;
      debug.errors.push(`AgentProcess: ${error instanceof Error ? error.message : String(error)}`);
    }

    // Overall status
    const hasErrors = debug.errors.length > 0;
    debug.overall = {
      status: hasErrors ? 'FAILED' : 'SUCCESS',
      errorCount: debug.errors.length,
      errors: debug.errors
    };

    res.status(hasErrors ? 500 : 200).json(debug);

  } catch (error) {
    debug.errors.push(`Handler error: ${error instanceof Error ? error.message : String(error)}`);
    debug.overall = {
      status: 'FAILED',
      errorCount: debug.errors.length,
      errors: debug.errors
    };
    
    res.status(500).json(debug);
  }
}
