#!/usr/bin/env tsx
/*
  CLI Wrapper for Tenzo Analytics Agent
  
  This file provides a command-line interface to the SimpleLLMAgent.
  The actual analytics logic is in tenzoAgent.ts.
  
  Usage examples:
    npm run tenzo -- ask "revenue last week" --merchant merch123 --debug
    npm run tenzo -- help
*/

import { spawn } from 'child_process';
import readline from 'readline';
import fs from 'fs';
import path from 'path';

// Import the core agent from the new api-app location
import { SimpleLLMAgent } from '../api-app/agent/tenzoAgent';

function parseArgs(argv: string[]): { cmd?: string; rest: string[] } {
  const args = argv.slice(2);
  const cmd = args[0] && !args[0].startsWith('--') ? args[0] : undefined;
  const rest = cmd ? args.slice(1) : args;
  return { cmd, rest };
}

function runNode(commandArgs: string[]): Promise<number> {
  return new Promise((resolve) => {
    const p = spawn('tsx', commandArgs, { stdio: 'inherit', env: { ...process.env, DOTENV_SILENT: 'true', DOTENV_CONFIG_SILENT: 'true', DOTENVX_QUIET: 'true' } });
    p.on('close', (code) => resolve(code || 0));
  });
}

function help() {
  console.log(`tenzo CLI

Commands:
  tenzo ask "<prompt>" --merchant <linkId> [--debug]
  tenzo help

Examples:
  tenzo ask "break down revenue by location last week" --merchant merchantaq9b4o
  tenzo ask "revenue last month" --merchant merch123 --debug

Interactive commands:
  /help            Show this help
  /debug on|off    Toggle debug logging for this session
`);
}

async function main() {
  const { cmd, rest } = parseArgs(process.argv);

  if (!cmd) {
    // Interactive REPL mode
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const defaultMerchant = process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o';
    let merchantId: string = defaultMerchant;
    let debugMode = false;
    // LLM handles conversation context internally
    const askQ = (q: string) => new Promise<string>((res) => rl.question(q, (a) => res(a)));
    console.log(`Connected to merchant: ${merchantId}`);
    console.log('Welcome! Ask a question to get started. For other commands, type /help');
    
    for (;;) {
      const line = (await askQ('tenzo> ')).trim();
      if (!line) continue;
      if (line === 'exit' || line === 'quit') break;
      if (line === 'help' || line === '/help' || line === '?') { help(); continue; }
      if (line.startsWith('/debug')) {
        const arg = line.split(/\s+/)[1] || '';
        if (arg.toLowerCase() === 'on') debugMode = true;
        else if (arg.toLowerCase() === 'off') debugMode = false;
        else debugMode = !debugMode;
        console.log(`Debug ${debugMode ? 'ON' : 'OFF'}`);
        continue;
      }
      
      // Treat as a fresh question
      {
        // Use our LLM Agent instead of run-request.ts
        const agent = new SimpleLLMAgent(merchantId, debugMode);
        try {
          console.log(`🤖 Processing: "${line}"`);
          const result = await agent.process(line);
          
          if (debugMode) {
            console.log('Debug - Full result:', result);
          }
          
          // Display the conversational response
          if (result.response) {
            console.log(result.response);
          }
        } catch (error) {
          console.error('Error:', error);
          if (debugMode) {
            console.error('Debug - Full error:', error);
          }
        }
      }
    }
    rl.close();
    process.exit(0);
  }

  if (cmd === 'ask') {
    // Use our new LLM Agent instead of run-request.ts
    const args: string[] = [];
    let prompt = '';
    let merchantId = '';
    let debugFlag = false;
    
    // Parse arguments
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === '--merchant' && i + 1 < rest.length) {
        merchantId = rest[i + 1];
        i++; // Skip the value
      } else if (rest[i] === '--prompt' && i + 1 < rest.length) {
        prompt = rest[i + 1];
        i++; // Skip the value
      } else if (rest[i] === '--debug') {
        debugFlag = true;
      } else if (!rest[i].startsWith('--') && !prompt) {
        // First non-flag argument is the prompt
        prompt = rest[i];
      }
    }
    
    if (!prompt) {
      console.error('Usage: tenzo ask "<prompt>" --merchant <merchantId>');
      process.exit(1);
    }
    
    if (!merchantId) {
      console.error('Usage: tenzo ask "<prompt>" --merchant <merchantId>');
      process.exit(1);
    }
    
    // Use our LLM Agent
    const agent = new SimpleLLMAgent(merchantId, debugFlag);
    try {
      const result = await agent.process(prompt);
      
      if (result.status === 'success') {
        if (debugFlag) {
          console.log(`📋 Plan:`, JSON.stringify(result.plan, null, 2));
          console.log(`📊 Results:`, JSON.stringify(result.results, null, 2));
        }
        
        // Display the conversational response cleanly
        if (result.response) {
          console.log(result.response);
        }
      } else {
        console.log(`❌ Error: ${result.error}`);
        process.exit(1);
      }
    } catch (error) {
      console.error('Error:', error);
      process.exit(1);
    }
    
    process.exit(0);
  }

  console.error(`Unknown command: ${cmd}`);
  help();
  process.exit(1);
}

main();


