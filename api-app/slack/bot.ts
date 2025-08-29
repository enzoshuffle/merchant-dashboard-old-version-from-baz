import { SimpleLLMAgent } from '../agent/tenzoAgent';
import { BotConfig, SlackEvent, SlackBotResponse } from './types';

export class TenzoSlackBot {
  private agent: SimpleLLMAgent;
  private config: BotConfig;

  constructor(config: BotConfig) {
    this.config = config;
    this.agent = new SimpleLLMAgent(config.merchantId, config.debug);
  }

  async handleMessage(event: SlackEvent): Promise<SlackBotResponse> {
    try {
      // Extract the user's question from the Slack message
      const userQuestion = this.extractQuestion(event.text);
      
      if (!userQuestion) {
        return {
          text: "Hi! I'm your Tenzo analytics assistant. Ask me questions about revenue, tickets, locations, or trends!",
          response_type: 'ephemeral'
        };
      }

      // Process the question using our existing agent
      const result = await this.agent.process(userQuestion);
      
      if (result.status === 'success') {
        // Format the response for Slack
        const response = this.formatResponseForSlack(result.response, result.results);
        
        return {
          text: response,
          thread_ts: event.thread_ts || event.ts, // Reply in thread if available
          response_type: 'in_channel'
        };
      } else {
        return {
          text: `❌ Sorry, I encountered an error: ${result.error || 'Unknown error'}`,
          response_type: 'ephemeral'
        };
      }
    } catch (error) {
      console.error('Error in Slack bot:', error);
      return {
        text: '❌ Sorry, I encountered an error processing your request. Please try again.',
        response_type: 'ephemeral'
      };
    }
  }

  private extractQuestion(text: string): string | null {
    // Remove bot mentions and clean up the text
    const cleaned = text
      .replace(/<@[A-Z0-9]+>/g, '') // Remove bot mentions
      .replace(/^\s+|\s+$/g, '') // Trim whitespace
      .replace(/^tenzo\s+/i, '') // Remove "tenzo" prefix if present
      .replace(/^bot\s+/i, ''); // Remove "bot" prefix if present
    
    return cleaned.length > 0 ? cleaned : null;
  }

  private formatResponseForSlack(response: string, results: any[]): string {
    // Truncate if too long for Slack
    if (response.length > this.config.maxResponseLength) {
      response = response.substring(0, this.config.maxResponseLength - 100) + '...\n\n*Response truncated due to length. Ask a more specific question for a focused answer.*';
    }

    // Add some Slack-friendly formatting
    response = response
      .replace(/\*\*(.*?)\*\*/g, '*$1*') // Convert markdown bold to Slack bold
      .replace(/```(.*?)```/g, '`$1`') // Convert code blocks to inline code
      .replace(/\n- /g, '\n• ') // Convert markdown lists to Slack bullets
      .replace(/\n\d+\. /g, '\n• '); // Convert numbered lists to bullets

    // Add a helpful footer
    response += '\n\n---\n💡 *Tip: Ask follow-up questions to dive deeper into the data!*';

    return response;
  }

  // Method to handle app mentions specifically
  async handleAppMention(event: SlackEvent): Promise<SlackBotResponse> {
    return this.handleMessage(event);
  }

  // Method to handle direct messages
  async handleDirectMessage(event: SlackEvent): Promise<SlackBotResponse> {
    return this.handleMessage(event);
  }
}
