# Tenzo Analytics System - How It Works

## Overview

The Tenzo Analytics System is a **conversational analytics platform** powered by LLM orchestration. Users can ask natural language questions about merchant data and get intelligent, contextual insights. The system uses a single LLM agent that handles intent understanding, tool selection, execution planning, and conversation context.

## 🚀 **Current Architecture: LLM as Orchestrator**

### Core Components

1. **SimpleLLMAgent** (`tenzo.ts`)
   - **Single LLM orchestrator** that handles all queries intelligently
   - **Conversation context management** with persistent file-based storage
   - **Automatic tool selection** based on user intent
   - **Intelligent workflow planning** without hardcoded rules

2. **Tool Registry** (`toolRegistry.ts`)
   - **Rich metadata** for each analytics tool (tags, inputKinds, preferredFor)
   - **Tool discovery** functions for flexible LLM selection
   - **Parameter mapping hints** for automatic data flow
   - **Comprehensive tool descriptions** for LLM understanding

3. **Conversation Context** (Built into SimpleLLMAgent)
   - **Persistent storage** in `.tenzo-conversations/global-context.json`
   - **Smart context search** for relevant previous conversations
   - **Rich metadata** storing queries, tools used, and key insights
   - **Cross-session persistence** for ongoing conversations

## 🔄 **How It Works Now**

### 1. User Input
```
User asks: "revenue by location last week"
```

### 2. LLM Planning
```
Prompt → LLM → Execution Plan
  ↓
{
  "steps": [
    { "tool": "tenzo.fetchRevenueCentersPerLocation", "params": {...} },
    { "tool": "aggregate.byDate", "params": {...} },
    { "tool": "tenzo.fetchLocations", "params": {...} },
    { "tool": "aggregate.joinLocationNames", "params": {...} },
    { "tool": "aggregate.toTable", "params": {...} }
  ]
}
```

### 3. Intelligent Execution
```
Plan → Execute each step → Auto-wire parameters → Results
  ↓
LLM generates conversational response with insights
```

### 4. Context Storage
```
Results → Extract metadata → Store in context file → Ready for next query
```

## ✨ **Key Features**

### **Conversational Intelligence**
- **Context Awareness**: Remembers previous queries and builds on them
- **Natural Follow-ups**: "Compare this to the previous week" works seamlessly
- **Intent Understanding**: LLM figures out the best approach for each query
- **No Hardcoded Rules**: System adapts to any type of analysis request

### **Smart Tool Orchestration**
- **Automatic Selection**: LLM chooses the right tools for each query
- **Parameter Wiring**: Tools automatically pass data between steps
- **Workflow Optimization**: LLM plans efficient execution paths
- **Error Recovery**: Intelligent handling of incomplete workflows

### **Rich Context Management**
- **Persistent Memory**: Conversations stored across sessions
- **Smart Search**: Finds relevant context for current queries
- **Metadata Extraction**: Stores exact tools used and key insights
- **Efficient Storage**: Only essential information stored

## 🛠️ **Available Tools**

### **Data Fetching**
- `tenzo.fetchRevenueCentersPerLocation`: Get revenue data by location
- `tenzo.fetchSalesDay`: Get daily sales data
- `tenzo.fetchLocations`: Get available merchant locations
- `tenzo.fetchAreas`: Get available merchant areas
- `tenzo.fetchTickets`: Get ticket sales data

### **Data Aggregation**
- `aggregate.byDate`: Group data by date, week, or month
- `aggregate.breakdownBy`: Break down totals by dimensions
- `aggregate.topN`: Get top N performers
- `aggregate.detectTrends`: Identify trends in time series data
- `aggregate.comparePeriods`: Compare different time periods

### **Data Enrichment**
- `aggregate.joinLocationNames`: Add human-readable location names
- `aggregate.toTable`: Present data in readable table format

## 📱 **Usage Examples**

### **Simple Revenue Query**
```bash
npm run tenzo -- ask "revenue last week" --merchant merch123
```

### **Location Breakdown**
```bash
npm run tenzo -- ask "revenue by location last week" --merchant merch123
```

### **Follow-up Questions**
```bash
# First query
npm run tenzo -- ask "revenue last week" --merchant merch123

# Follow-up (uses context!)
npm run tenzo -- ask "What caused the spike on August 23?" --merchant merch123
npm run tenzo -- ask "Compare this to the previous week" --merchant merch123
```

### **Interactive Mode**
```bash
npm run tenzo
tenzo> revenue today
tenzo> /debug on
tenzo> revenue by location this month
```

## 🔧 **Configuration**

### **Environment Variables**
- `OPENAI_API_KEY`: Required for LLM orchestration
- `TENZO_DEFAULT_MERCHANT`: Default merchant ID for interactive mode

### **Debug Mode**
- Use `--debug` flag for verbose output
- Shows execution plans, tool outputs, and detailed results
- Interactive mode: `/debug on` and `/debug off`

## 🚀 **Development Status**

### **✅ Completed**
- **LLM Orchestrator**: Single agent handling all queries
- **Conversation Context**: Persistent file-based storage
- **Tool Discovery**: Rich metadata for flexible tool selection
- **Auto-wiring**: Intelligent parameter passing between tools
- **Clean Output**: Professional, conversational responses

### **🔄 In Progress**
- **Slack Integration**: Web interface for team collaboration
- **Enhanced Context**: Better metadata extraction and search

### **📋 Planned**
- **Web Dashboard**: Full web interface
- **Advanced Analytics**: Complex multi-dimensional analysis
- **Performance Optimization**: Caching and query optimization

## 🧪 **Testing**

### **Unit Tests**
```bash
npx tsx scripts/test-analytics.ts
```

### **Integration Tests**
```bash
# Test basic functionality
npm run tenzo -- ask "revenue today" --merchant merch123

# Test conversation context
npm run tenzo -- ask "revenue last week" --merchant merch123
npm run tenzo -- ask "compare to previous week" --merchant merch123

# Test debug mode
npm run tenzo -- ask "revenue today" --merchant merch123 --debug
```

## 🎯 **Architecture Benefits**

### **Simplicity**
- **Single orchestrator** instead of complex rule-based system
- **75% code reduction** from previous architecture
- **Clear separation** of concerns

### **Flexibility**
- **No hardcoded workflows** - LLM adapts to any request
- **Easy to extend** - just add tools to registry
- **Natural language** - no need to learn specific syntax

### **Maintainability**
- **Centralized logic** in SimpleLLMAgent
- **Rich metadata** makes tools self-documenting
- **Conversation context** provides natural debugging

## 🔮 **Future Vision**

### **Immediate (Next 2 weeks)**
- **Slack Integration**: Team collaboration via Slack
- **Enhanced Context**: Better metadata extraction

### **Short Term (1-2 months)**
- **Web Dashboard**: Full web interface
- **Advanced Analytics**: Complex multi-step workflows
- **Performance Optimization**: Caching and query optimization

### **Long Term (3+ months)**
- **Multi-tenant Support**: Multiple merchant organizations
- **Advanced AI Features**: Predictive analytics, anomaly detection
- **API Platform**: External integrations and webhooks

---

## 🎉 **Current Achievement**

We've successfully transformed a complex, rule-based analytics system into a **simple, intelligent, conversational platform**. The LLM orchestrator handles all the complexity while maintaining a clean, maintainable codebase. Users can now ask natural questions and get intelligent, contextual responses that build on previous conversations.

**The system is now:**
- ✅ **Conversational**: Maintains context across queries
- ✅ **Intelligent**: LLM figures out the best approach for each request
- ✅ **Simple**: Single orchestrator instead of complex rules
- ✅ **Maintainable**: Clean, focused codebase
- ✅ **Extensible**: Easy to add new tools and capabilities
