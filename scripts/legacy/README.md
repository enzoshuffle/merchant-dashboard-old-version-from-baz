# Legacy Scripts

This folder contains scripts from the old deterministic analytics system that have been replaced by the new LLM-as-Orchestrator architecture.

## What Was Moved Here

### Old Deterministic System (Completely Replaced)
- **`run-request.ts`** - Old slot extraction + hardcoded workflows
- **`slotExtractor.ts`** - Old deterministic slot extraction logic
- **`planValidator.ts`** - Old plan validation and normalization
- **`dateResolver.ts`** - Old date resolution utilities

### Old LLM Components (Different Architecture)
- **`llm/slotFiller.ts`** - Old LLM slot filling (different from new system)

### Unused Utilities
- **`dev-tenzo-introspect.ts`** - Data inspection utility
- **`tenzo-scope-check.ts`** - OAuth scope checking
- **`tenzo-capability-map.ts`** - Old capability mapping
- **`conversation.ts`** - Old conversation logic
- **`intent.ts`** - Old intent handling

### Old Test Files
- **`test-analytics.js`** - Old JavaScript version of test suite

## Why These Were Moved

The new LLM-as-Orchestrator system:
1. **Replaces slot extraction** with natural language understanding
2. **Replaces hardcoded workflows** with metadata-driven tool discovery
3. **Replaces deterministic planning** with LLM-generated execution plans
4. **Replaces manual validation** with intelligent workflow building

## Current Active System

The new system is in the parent `scripts/` folder:
- **`tenzo.ts`** - Main LLM entry point
- **`toolRegistry.ts`** - Tool metadata for discovery
- **`test-analytics.ts`** - LLM infrastructure tests

## Migration Notes

If you need to reference the old system:
1. The logic has been preserved here for reference
2. Key concepts have been migrated to the new system
3. The new system is more flexible and conversational
4. Tests now validate the LLM infrastructure instead of hardcoded rules

## Data Generation Scripts

The `data-generation/` folder in the parent directory contains unrelated scripts for CSV processing and analysis that are not part of the analytics system.

