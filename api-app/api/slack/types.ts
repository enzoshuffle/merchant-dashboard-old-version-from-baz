// Slack bot event types
export interface SlackEvent {
  type: string;
  user: string;
  text: string;
  channel: string;
  ts: string;
  thread_ts?: string;
}

export interface SlackMessageEvent extends SlackEvent {
  type: 'message';
  subtype?: string;
}

export interface SlackAppMentionEvent extends SlackEvent {
  type: 'app_mention';
}

export interface SlackBotResponse {
  text: string;
  thread_ts?: string;
  response_type?: 'in_channel' | 'ephemeral';
}

// Bot configuration
export interface BotConfig {
  merchantId: string;
  debug: boolean;
  maxResponseLength: number;
}
