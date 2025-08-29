import { VercelRequest, VercelResponse } from '@vercel/node';
import { TenzoSlackBot } from './bot';
import { BotConfig } from './types';

// Bot configuration
const botConfig: BotConfig = {
  merchantId: process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o',
  debug: process.env.NODE_ENV === 'development',
  maxResponseLength: 3000 // Slack's limit is 3000 characters
};

// Initialize the bot
const bot = new TenzoSlackBot(botConfig);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { type, event, challenge } = req.body;

    // Handle Slack URL verification challenge
    if (type === 'url_verification' && challenge) {
      return res.status(200).json({ challenge });
    }

    // Handle Slack events
    if (type === 'event_callback' && event) {
      const response = await handleSlackEvent(event);
      
      if (response) {
        // Send response back to Slack
        await sendSlackResponse(response, event.channel);
      }
      
      return res.status(200).json({ ok: true });
    }

    // Handle interactive components (buttons, menus, etc.)
    if (type === 'interactive_message' || type === 'block_actions') {
      // For now, just acknowledge
      return res.status(200).json({ ok: true });
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Error handling Slack request:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

async function handleSlackEvent(event: any) {
  try {
    // Handle different event types
    switch (event.type) {
      case 'app_mention':
        return await bot.handleAppMention(event);
      
      case 'message':
        // Only respond to direct messages (not channel messages)
        if (event.channel_type === 'im') {
          return await bot.handleDirectMessage(event);
        }
        break;
      
      default:
        console.log('Unhandled event type:', event.type);
    }
  } catch (error) {
    console.error('Error handling Slack event:', error);
    return {
      text: '❌ Sorry, I encountered an error processing your request.',
      response_type: 'ephemeral'
    };
  }
}

async function sendSlackResponse(response: any, channel: string) {
  try {
    const slackToken = process.env.SLACK_BOT_TOKEN;
    if (!slackToken) {
      console.error('Missing SLACK_BOT_TOKEN environment variable');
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
      console.error('Failed to send Slack response:', await slackResponse.text());
    }
  } catch (error) {
    console.error('Error sending Slack response:', error);
  }
}
