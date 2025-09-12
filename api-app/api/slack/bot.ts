import { SimpleLLMAgent } from '../../agent/tenzoAgent';
import { BotConfig, SlackEvent, SlackBotResponse } from './types';

export class TenzoSlackBot {
  private agent: SimpleLLMAgent | null = null;
  private config: BotConfig;
  private initError: string | null = null;

  constructor(config: BotConfig) {
    this.config = config;
    try {
      console.log('Creating SimpleLLMAgent with:', { merchantId: config.merchantId, debug: config.debug });
      this.agent = new SimpleLLMAgent(config.merchantId, config.debug);
      console.log('SimpleLLMAgent created successfully');
    } catch (error) {
      console.error('Failed to create SimpleLLMAgent:', error);
      this.initError = error instanceof Error ? error.message : 'Unknown error';
      this.agent = null;
    }
  }

  async handleMessage(event: SlackEvent): Promise<SlackBotResponse> {
    try {
      // Check if agent is available first
      if (!this.agent) {
        return {
          text: `❌ **Bot Initialization Error**: ${this.initError || 'Agent not initialized'}\n\nThis usually means there's an issue with the Tenzo API connection or environment variables.`,
          response_type: 'ephemeral'
        };
      }

      // Extract the user's question from the Slack message
      const userQuestion = this.extractQuestion(event.text);
      
      if (!userQuestion) {
        return {
          text: "Hi! I'm your Tenzo analytics assistant. Ask me questions about revenue, tickets, locations, or trends!",
          response_type: 'ephemeral'
        };
      }

      console.log(`🤖 Processing question: "${userQuestion}"`);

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
        // Provide detailed error information
        const errorDetails = this.formatErrorForSlack(result.error, userQuestion);
        return {
          text: errorDetails,
          response_type: 'ephemeral'
        };
      }
    } catch (error) {
      console.error('Error in Slack bot:', error);
      const errorDetails = this.formatErrorForSlack(error, event.text);
      return {
        text: errorDetails,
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

  private formatErrorForSlack(error: any, userQuestion: string): string {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const timestamp = new Date().toISOString();
    
    // Categorize common errors
    let errorCategory = 'Unknown Error';
    let suggestedAction = 'Please try again or contact support.';
    
    if (errorMessage.includes('rate limit') || errorMessage.includes('429')) {
      errorCategory = 'Rate Limit Exceeded';
      suggestedAction = 'The Tenzo API is being rate limited. Please wait a few minutes and try again.';
    } else if (errorMessage.includes('401') || errorMessage.includes('unauthorized')) {
      errorCategory = 'Authentication Error';
      suggestedAction = 'There\'s an issue with the Tenzo API credentials. This needs to be fixed by an administrator.';
    } else if (errorMessage.includes('403') || errorMessage.includes('forbidden')) {
      errorCategory = 'Permission Error';
      suggestedAction = 'The bot doesn\'t have permission to access this data. This needs to be fixed by an administrator.';
    } else if (errorMessage.includes('404') || errorMessage.includes('not found')) {
      errorCategory = 'Data Not Found';
      suggestedAction = 'The requested data doesn\'t exist. Try asking about a different time period or location.';
    } else if (errorMessage.includes('timeout') || errorMessage.includes('TIMEOUT')) {
      errorCategory = 'Request Timeout';
      suggestedAction = 'The request took too long to process. Try asking a more specific question or a shorter time period.';
    } else if (errorMessage.includes('network') || errorMessage.includes('connection')) {
      errorCategory = 'Network Error';
      suggestedAction = 'There\'s a network connectivity issue. Please try again in a moment.';
    } else if (errorMessage.includes('OpenAI') || errorMessage.includes('LLM')) {
      errorCategory = 'AI Processing Error';
      suggestedAction = 'There\'s an issue with the AI processing. Please try rephrasing your question.';
    } else if (errorMessage.includes('Supabase') || errorMessage.includes('database')) {
      errorCategory = 'Database Error';
      suggestedAction = 'There\'s an issue with the database connection. This needs to be fixed by an administrator.';
    }
    
    return `❌ **${errorCategory}**

*Question:* "${userQuestion}"
*Error:* \`${errorMessage}\`
*Time:* ${timestamp}

**Suggested Action:** ${suggestedAction}

*Technical Details:* This error has been logged for debugging. If this persists, please contact support with the timestamp above.`;
  }

  // Method to handle app mentions specifically
  async handleAppMention(event: SlackEvent): Promise<SlackBotResponse> {
    return this.handleMessage(event);
  }

  // Method to handle direct messages
  async handleDirectMessage(event: SlackEvent): Promise<SlackBotResponse> {
    return this.handleMessage(event);
  }

  // Method to check bot status
  getStatus(): { available: boolean; error?: string } {
    if (this.agent) {
      return { available: true };
    } else {
      return { available: false, error: this.initError || 'Agent not initialized' };
    }
  }
}
