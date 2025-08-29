import { ConversationEntry } from '../tenzoAgent';

export interface IConversationStorage {
  loadContext(): Promise<ConversationEntry[]>;
  saveContext(context: ConversationEntry[]): Promise<void>;
  addEntry(entry: ConversationEntry): Promise<void>;
  findRelevantContext(currentQuery: string, merchantId: string): Promise<ConversationEntry[]>;
}
