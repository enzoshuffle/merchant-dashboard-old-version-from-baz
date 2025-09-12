import { VercelRequest, VercelResponse } from '@vercel/node';
import { TenzoSlackBot } from './bot';
import { BotConfig } from './types';
import { createClient } from '@supabase/supabase-js';

// Bot configuration
const botConfig: BotConfig = {
  merchantId: process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o',
  debug: process.env.NODE_ENV === 'development',
  maxResponseLength: 3000 // Slack's limit is 3000 characters
};

// Initialize Supabase client for logging
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY!
);

// Request timeout (30 seconds)
const REQUEST_TIMEOUT = 30000;

// Initialize the bot with error handling
let bot: TenzoSlackBot | null = null;
try {
  console.log('Initializing TenzoSlackBot...');
  bot = new TenzoSlackBot(botConfig);
  console.log('TenzoSlackBot initialized successfully');
} catch (error) {
  console.error('Failed to initialize TenzoSlackBot:', error);
  bot = null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const requestId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const startTime = Date.now();
  
  console.log(`[${requestId}] Slack endpoint called:`, {
    method: req.method,
    url: req.url,
    userAgent: req.headers['user-agent'],
    timestamp: new Date().toISOString()
  });

  // Only allow POST requests
  if (req.method !== 'POST') {
    console.log(`[${requestId}] Method not allowed:`, req.method);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Set up timeout
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Request timeout')), REQUEST_TIMEOUT);
  });

  try {
    const { type, event, challenge } = req.body;
    console.log(`[${requestId}] Request body parsed:`, { 
      type, 
      eventType: event?.type, 
      eventTs: event?.ts,
      userId: event?.user,
      channel: event?.channel,
      hasChallenge: !!challenge 
    });

    // Log request to Supabase
    await logRequest(requestId, {
      type,
      eventType: event?.type,
      eventTs: event?.ts,
      userId: event?.user,
      channel: event?.channel,
      timestamp: new Date().toISOString(),
      processingTime: Date.now() - startTime
    });

    // Handle Slack URL verification challenge
    if (type === 'url_verification' && challenge) {
      console.log(`[${requestId}] Handling URL verification challenge`);
      return res.status(200).json({ challenge });
    }

    // Check if bot is available
    if (!bot) {
      console.error(`[${requestId}] Bot not initialized, cannot handle request`);
      await logError(requestId, 'Bot not initialized');
      return res.status(500).json({ error: 'Bot not available' });
    }

    // Check bot status
    const botStatus = bot.getStatus();
    if (!botStatus.available) {
      console.error(`[${requestId}] Bot agent not available:`, botStatus.error);
      await logError(requestId, `Bot agent not available: ${botStatus.error}`);
      return res.status(500).json({ 
        error: 'Bot agent not available', 
        details: botStatus.error 
      });
    }

    // Handle Slack events with timeout
    if (type === 'event_callback' && event && bot) {
      console.log(`[${requestId}] Handling Slack event:`, event.type);
      
      const eventProcessingPromise = handleSlackEventWithTimeout(requestId, event);
      const response = await Promise.race([eventProcessingPromise, timeoutPromise]);
      
      if (response) {
        // Send response back to Slack
        const sendPromise = sendSlackResponseWithTimeout(requestId, response, event.channel);
        await Promise.race([sendPromise, timeoutPromise]);
      }
      
      const totalTime = Date.now() - startTime;
      console.log(`[${requestId}] Request completed successfully in ${totalTime}ms`);
      
      return res.status(200).json({ ok: true });
    }

    // Handle interactive components (buttons, menus, etc.)
    if (type === 'interactive_message' || type === 'block_actions') {
      console.log(`[${requestId}] Handling interactive component`);
      return res.status(200).json({ ok: true });
    }

    console.log(`[${requestId}] No specific handler for request type:`, type);
    return res.status(200).json({ ok: true });
    
  } catch (error) {
    const totalTime = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    console.error(`[${requestId}] Error handling Slack request (${totalTime}ms):`, error);
    
    // Log error to Supabase
    await logError(requestId, errorMessage, {
      processingTime: totalTime,
      errorStack: error instanceof Error ? error.stack : undefined
    });
    
    return res.status(500).json({ 
      error: 'Internal server error',
      details: errorMessage,
      requestId
    });
  }
}

// Helper function to log requests to Supabase
async function logRequest(requestId: string, data: any) {
  try {
    await supabase.from('slack_requests').insert({
      request_id: requestId,
      type: data.type,
      event_type: data.eventType,
      event_ts: data.eventTs,
      user_id: data.userId,
      channel: data.channel,
      timestamp: data.timestamp,
      processing_time: data.processingTime,
      status: 'processing'
    });
  } catch (error) {
    console.error(`[${requestId}] Failed to log request:`, error);
  }
}

// Helper function to log errors to Supabase
async function logError(requestId: string, error: string, metadata?: any) {
  try {
    await supabase.from('slack_requests').update({
      status: 'error',
      error_message: error,
      error_metadata: metadata,
      completed_at: new Date().toISOString()
    }).eq('request_id', requestId);
  } catch (logError) {
    console.error(`[${requestId}] Failed to log error:`, logError);
  }
}

// Helper function to update request status
async function updateRequestStatus(requestId: string, status: string, metadata?: any) {
  try {
    await supabase.from('slack_requests').update({
      status,
      completed_at: new Date().toISOString(),
      ...metadata
    }).eq('request_id', requestId);
  } catch (error) {
    console.error(`[${requestId}] Failed to update request status:`, error);
  }
}

// Timeout wrapper for Slack event handling
async function handleSlackEventWithTimeout(requestId: string, event: any) {
  try {
    console.log(`[${requestId}] Processing Slack event:`, event.type);
    
    if (!bot) {
      console.error(`[${requestId}] Bot not available for event handling`);
      await logError(requestId, 'Bot not available for event handling');
      return {
        text: '❌ Bot not available.',
        response_type: 'ephemeral'
      };
    }
    
    // Handle different event types
    switch (event.type) {
      case 'app_mention':
        console.log(`[${requestId}] Handling app mention`);
        const response = await bot.handleAppMention(event);
        await updateRequestStatus(requestId, 'success', { 
          responseLength: response?.text?.length || 0 
        });
        return response;
      
      case 'message':
        // Only respond to direct messages (not channel messages)
        if (event.channel_type === 'im') {
          console.log(`[${requestId}] Handling direct message`);
          const response = await bot.handleDirectMessage(event);
          await updateRequestStatus(requestId, 'success', { 
            responseLength: response?.text?.length || 0 
          });
          return response;
        }
        console.log(`[${requestId}] Ignoring channel message`);
        await updateRequestStatus(requestId, 'ignored', { reason: 'channel_message' });
        break;
      
      default:
        console.log(`[${requestId}] Unhandled event type:`, event.type);
        await updateRequestStatus(requestId, 'ignored', { reason: 'unhandled_event_type' });
    }
  } catch (error) {
    console.error(`[${requestId}] Error handling Slack event:`, error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    await logError(requestId, `Event handling error: ${errorMessage}`);
    
    // Provide more detailed error information
    let errorCategory = 'Processing Error';
    if (errorMessage.includes('timeout') || errorMessage.includes('TIMEOUT')) {
      errorCategory = 'Request Timeout';
    } else if (errorMessage.includes('rate limit') || errorMessage.includes('429')) {
      errorCategory = 'Rate Limit Exceeded';
    } else if (errorMessage.includes('network') || errorMessage.includes('connection')) {
      errorCategory = 'Network Error';
    }
    
    return {
      text: `❌ **${errorCategory}**

*Error:* \`${errorMessage}\`
*Request ID:* \`${requestId}\`
*Time:* ${new Date().toISOString()}

**Suggested Action:** Please try again in a moment. If this persists, contact support with the Request ID above.`,
      response_type: 'ephemeral'
    };
  }
}

// Timeout wrapper for sending Slack responses
async function sendSlackResponseWithTimeout(requestId: string, response: any, channel: string) {
  try {
    console.log(`[${requestId}] Sending Slack response to channel:`, channel);
    const slackToken = process.env.SLACK_BOT_TOKEN;
    if (!slackToken) {
      console.error(`[${requestId}] Missing SLACK_BOT_TOKEN environment variable`);
      await logError(requestId, 'Missing SLACK_BOT_TOKEN');
      return;
    }

    const slackResponse = await fetch('https://slack.com/api/chat.postMessage', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${slackToken}`
      },
      body: JSON.stringify({
        channel,
        text: response.text,
        thread_ts: response.thread_ts,
        response_type: response.response_type || 'in_channel'
      })
    });

    if (!slackResponse.ok) {
      const errorText = await slackResponse.text();
      console.error(`[${requestId}] Slack API error:`, slackResponse.status, errorText);
      await logError(requestId, `Slack API error: ${slackResponse.status} ${errorText}`);
    } else {
      console.log(`[${requestId}] Slack response sent successfully`);
      await updateRequestStatus(requestId, 'sent', { 
        slackStatus: slackResponse.status,
        responseLength: response?.text?.length || 0 
      });
    }
  } catch (error) {
    console.error(`[${requestId}] Error sending Slack response:`, error);
    await logError(requestId, `Send response error: ${error instanceof Error ? error.message : String(error)}`);
  }
}
