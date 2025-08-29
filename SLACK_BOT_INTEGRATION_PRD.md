# Slack Bot Integration PRD
## Tenzo Analytics Bot for Team Collaboration

### **Project Overview**
Integrate our existing Tenzo CLI analytics system with Slack to enable non-technical team members to access restaurant analytics through natural language queries, while maintaining the sophisticated conversation memory and tool chain architecture we've already built.

### **Objectives**

#### **Primary Goals**
1. **Democratize Analytics Access**: Enable team members without CLI knowledge to query restaurant data
2. **Maintain Feature Parity**: Provide Slack users with the same capabilities as CLI users
3. **Preserve Investment**: Reuse existing conversation memory and tool chain architecture
4. **Minimize Development Risk**: Leverage tested, working code rather than rebuilding

#### **Success Metrics**
- Team members can successfully query revenue, tickets, and location data via Slack
- Response quality matches CLI experience
- Conversation context works across Slack sessions
- Zero regression in existing CLI functionality

### **Current State Analysis**

#### **What We Have Built**
Our system already includes a sophisticated analytics engine with:

1. **Intelligent LLM Agent** (`SimpleLLMAgent`)
   - Understands natural language queries
   - Automatically selects appropriate tools
   - Generates conversational responses using OpenAI

2. **Comprehensive Tool Registry** (`toolRegistry.ts`)
   - 20+ analytics tools covering revenue, tickets, locations, trends
   - Automatic data flow between tools
   - Built-in aggregation and presentation capabilities

3. **Conversation Memory System**
   - Persistent storage in `.tenzo-conversations/global-context.json`
   - Relevance scoring to find related conversations
   - Context-aware responses across sessions

4. **Tenzo API Integration**
   - Robust authentication and token management
   - Pagination handling for large datasets
   - Error handling and retry logic

5. **Working CLI Interface** (`scripts/tenzo.ts`)
   - Interactive REPL mode
   - Command-line argument parsing
   - Debug logging and error reporting

#### **Evidence of Current Capabilities**
```bash
# These commands already work perfectly:
npm run tenzo -- ask "revenue last week" --merchant merchantaq9b4o
npm run tenzo -- ask "break down revenue by location last week" --merchant merchantaq9b4o
npm run tenzo -- ask "tickets yesterday vs last week" --merchant merchantaq9b4o
```

The CLI automatically:
- Parses natural language into execution plans
- Fetches data from Tenzo API
- Applies appropriate aggregations
- Enriches with location names
- Generates conversational responses
- Stores context for future queries

### **Why We're Making This Decision**

#### **The Refactored Approach is Optimal Because:**

1. **Minimal Risk to Working Code**
   - Our CLI logic stays intact, just reorganized
   - Storage abstraction allows CLI to keep using files
   - Tool chain execution remains unchanged

2. **Full Feature Parity Guaranteed**
   - Slack users get exactly what CLI users get
   - Same conversation memory and context awareness
   - Same error handling and fallback behavior

3. **Conversation Memory Preserved**
   - Supabase storage maintains all existing functionality
   - Relevance scoring and context retrieval work identically
   - LLM integration for context-aware responses unchanged

4. **Reasonable Development Effort**
   - Estimated 1-2 weeks vs 2-3 weeks for custom implementation
   - Focus on making existing code modular, not rewriting logic
   - Can leverage existing Supabase setup and credentials

#### **What We're NOT Doing (And Why)**

- **❌ Rewriting the LLM Agent**: Already working perfectly
- **❌ Rebuilding Tool Registry**: Comprehensive and tested
- **❌ Custom Conversation Memory**: File-based system already optimal
- **❌ New API Endpoints**: CLI already handles all data flows

#### **What We ARE Doing (And Why)**

- **✅ Extracting SimpleLLMAgent**: Make it reusable for Slack
- **✅ Creating Storage Interface**: Allow different backends (files vs Supabase)
- **✅ Implementing Supabase Storage**: Enable conversation memory on Vercel
- **✅ Keeping CLI Unchanged**: Zero risk to existing functionality

### **Implementation Plan**

#### **Phase 1: Extract and Refactor Agent (Week 1)**
1. **Extract SimpleLLMAgent Class**
   ```typescript
   // scripts/tenzoAgent.ts (new file)
   export class SimpleLLMAgent {
     // Move entire agent class here
     // Make it importable by other modules
   }
   
   // scripts/tenzo.ts (modified)
   import { SimpleLLMAgent } from './tenzoAgent';
   // ... rest of CLI logic unchanged
   ```

2. **Create Storage Interface**
   ```typescript
   // scripts/storage/interface.ts
   interface IConversationStorage {
     loadContext(): Promise<ConversationEntry[]>;
     saveContext(context: ConversationEntry[]): Promise<void>;
     addEntry(entry: ConversationEntry): Promise<void>;
     findRelevantContext(currentQuery: string): Promise<ConversationEntry[]>;
   }
   ```

3. **Implement Supabase Storage**
   ```typescript
   // scripts/storage/supabaseStorage.ts
   export class SupabaseConversationStorage implements IConversationStorage {
     // Supabase implementation for serverless compatibility
   }
   ```

4. **Test CLI Still Works** with new modular structure

#### **Phase 2: Create Slack Integration (Week 2)**
1. **Create Slack Bot Wrapper**
   ```typescript
   // api-app/slack/bot.ts
   import { SimpleLLMAgent } from '../../scripts/tenzoAgent';
   
   export class SlackTenzoBot {
     private agent: SimpleLLMAgent;
     
     constructor(merchantId: string) {
       this.agent = new SimpleLLMAgent(merchantId, false);
     }
     
     async handleMessage(message: string) {
       const result = await this.agent.process(message);
       return result.response;
     }
   }
   ```

2. **Add Slack Event Endpoint**
   ```typescript
   // api-app/slack/index.ts
   router.post('/slack/events', async (req, res) => {
     // Handle Slack events and call bot
   });
   ```

3. **Deploy to Vercel** with environment variables

#### **Phase 3: Enhanced Slack Features & Testing (Week 3)**
1. **Interactive Components**
   - Quick merchant selection (if multiple merchants)
   - Date picker for time ranges
   - Common query buttons

2. **Error Handling & User Feedback**
   - Slack-friendly error messages
   - Progress indicators for long queries
   - Help and usage examples

3. **Team Testing**
   - Have team members try common queries
   - Gather feedback on response quality
   - Test conversation memory across sessions

4. **Performance Optimization**
   - Monitor response times
   - Optimize for Vercel serverless
   - Add caching if needed

### **Technical Architecture**

#### **Data Flow**
```
Slack Message → Express API → SimpleLLMAgent → Tool Registry → Tenzo API → Response → Slack
```

#### **File Structure**
```
api-app/
├── slack/ (new)
│   ├── index.ts      # Express routes
│   ├── bot.ts        # Slack wrapper
│   └── handlers.ts   # Event handlers
└── server-lib/ (existing - no changes)
    ├── tenzoApi.ts
    └── tenzoTools.ts

scripts/ (refactored)
├── tenzo.ts          # CLI interface (modified)
├── tenzoAgent.ts     # Extracted agent class (new)
├── storage/          # Storage implementations (new)
│   ├── interface.ts  # Storage interface
│   ├── fileStorage.ts # File-based storage (CLI)
│   └── supabaseStorage.ts # Supabase storage (Slack)
└── toolRegistry.ts   # No changes
```

#### **Environment Variables**
```bash
# Existing (already configured)
TENZO_CLIENT_ID=...
TENZO_CLIENT_SECRET=...
OPENAI_API_KEY=...
SUPABASE_URL=...
SUPABASE_ANON_KEY=...

# New for Slack
SLACK_BOT_TOKEN=xoxb-...
SLACK_SIGNING_SECRET=...
TENZO_DEFAULT_MERCHANT=merchantaq9b4o
```

### **Risk Assessment**

#### **Low Risk**
- **Functionality**: CLI already works, we're just adding a wrapper
- **Data**: Same Tenzo API calls, same authentication
- **Performance**: Vercel serverless handles scaling automatically

#### **Medium Risk**
- **Slack API Limits**: Rate limiting and message size constraints
- **User Experience**: Need to ensure Slack responses are user-friendly
- **Error Handling**: CLI errors need to be translated for Slack users

#### **Mitigation Strategies**
- Test with realistic user queries before deployment
- Implement proper error handling and user feedback
- Monitor Slack API usage and implement rate limiting if needed

### **Success Criteria**

#### **Functional Requirements**
- [ ] Team members can query revenue data via Slack
- [ ] Team members can query ticket data via Slack  
- [ ] Team members can query location-specific data via Slack
- [ ] Conversation context works across Slack sessions
- [ ] Response quality matches CLI experience

#### **Non-Functional Requirements**
- [ ] Response time < 10 seconds for typical queries
- [ ] 99% uptime (Vercel SLA)
- [ ] Zero regression in existing CLI functionality
- [ ] Team adoption > 80% within 2 weeks

### **Future Considerations**

#### **Phase 4: Web Interface (Future)**
- Reuse the same `SimpleLLMAgent` and tool registry
- Add web-based chat interface
- Implement user authentication and permissions
- Add data visualization and charts

#### **Phase 5: Advanced Features**
- Multi-tenant support for different restaurant groups
- Scheduled reports and alerts
- Integration with other business tools
- Advanced analytics and machine learning

### **Conclusion**

This Slack integration represents a strategic decision to leverage our existing investment in analytics infrastructure rather than rebuilding it. By refactoring our CLI into a modular system with abstracted storage, we:

1. **Minimize Risk**: Keep working code intact while making it reusable
2. **Maximize Reuse**: Leverage conversation memory and tool chains across platforms
3. **Accelerate Delivery**: Focus on Slack UX rather than rebuilding core logic
4. **Enable Future Growth**: Same architecture supports web interface and other integrations later

The refactored approach gives us the best of both worlds: preserved functionality with enhanced flexibility. It's not just the safest choice—it's the smartest choice for our current needs and future ambitions.
