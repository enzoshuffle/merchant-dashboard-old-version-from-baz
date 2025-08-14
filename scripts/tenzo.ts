#!/usr/bin/env tsx
/*
  Friendly CLI wrapper for conversation runs.

  Usage examples:
    npm run tenzo -- ask "revenue last week" --merchant merch123 --debug
    npm run tenzo -- answer <requestId> --answer "manchester"
    npm run tenzo -- scope
    npm run tenzo -- help
*/

import { spawn } from 'child_process';
import path from 'path';
import readline from 'readline';
import { classifyIntent } from './intent';
import { createContext, updateContext, type ConversationContext } from './conversation';

function parseArgs(argv: string[]): { cmd?: string; rest: string[] } {
  const args = argv.slice(2);
  const cmd = args[0] && !args[0].startsWith('--') ? args[0] : undefined;
  const rest = cmd ? args.slice(1) : args;
  return { cmd, rest };
}

function runNode(commandArgs: string[]): Promise<number> {
  return new Promise((resolve) => {
    const p = spawn('tsx', commandArgs, { stdio: 'inherit' });
    p.on('close', (code) => resolve(code ?? 0));
  });
}

function runNodeCapture(commandArgs: string[], echo: boolean = true): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const p = spawn('tsx', commandArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => { const s = String(d); out += s; if (echo) process.stdout.write(s); });
    p.stderr.on('data', (d) => { const s = String(d); err += s; if (echo) process.stderr.write(s); });
    p.on('close', (code) => resolve({ code: code ?? 0, stdout: out, stderr: err }));
  });
}

function help() {
  console.log(`tenzo CLI

Commands:
  tenzo ask "<prompt>" --merchant <linkId> [--debug] [--dry-run]
  tenzo answer <requestId> --answer "<text>" [--debug]
  tenzo scope
  tenzo help

Examples:
  tenzo ask "break down revenue by location last week" --merchant merchantaq9b4o
  tenzo answer 123e4567-e89b-12d3-a456-426614174000 --answer "manchester"

Interactive commands:
  /help            Show this help
  scope            Check OAuth scopes
  /debug on|off    Toggle debug logging for this session
`);
}

function printOutcome(stdout: string, stderr: string, exitCode?: number): { showedClar?: boolean } {
  const finalAnswerMatch = stdout.match(/Final answer:\n([\s\S]*)$/);
  if (finalAnswerMatch && finalAnswerMatch[1]) {
    const answer = finalAnswerMatch[1].trim();
    if (answer) {
      console.log(answer);
      return {};
    }
  }
  const clarMatch = stdout.match(/Clarification needed:[\s\S]*Options:/);
  if (clarMatch) {
    console.log('Clarification needed. Reply with the option number (e.g. 1) or the exact text.');
    return { showedClar: true };
  }
  const errMatch = stdout.match(/Execution failed:\s*([^\n]+)/i) || stderr.match(/Execution failed:\s*([^\n]+)/i) || stderr.match(/error[:\s]+([^\n]+)/i);
  if (errMatch) {
    console.log(`Error: ${errMatch[1].trim()}. Try /debug on for details.`);
    return {};
  }
  if (exitCode && exitCode !== 0) {
    console.log('Error: Request failed. Try /debug on for details.');
    return {};
  }
  // Fallback: print the last few lines of stdout if nothing matched
  const lines = stdout.trim().split(/\n/);
  const tail = lines.slice(-10).join('\n');
  if (tail) console.log(tail);
  return {};
}

function startSpinner(text: string) {
  const frames = ['⠋','⠙','⠹','⠸','⠼','⠴','⠦','⠧','⠇','⠏'];
  let i = 0;
  const timer = setInterval(() => {
    process.stdout.write(`\r${frames[i++ % frames.length]} ${text}   `);
  }, 80);
  return () => {
    clearInterval(timer);
    process.stdout.write('\r');
    try { (process.stdout as any).clearLine(0); } catch {}
  };
}

async function main() {
  const { cmd, rest } = parseArgs(process.argv);
  const root = process.cwd();
  const runRequestPath = path.join(root, 'scripts', 'run-request.ts');
  const scopeCheckPath = path.join(root, 'scripts', 'tenzo-scope-check.ts');

  if (!cmd) {
    // Interactive REPL mode
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const defaultMerchant = process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o';
    let merchantId: string = defaultMerchant;
    let lastRequestId: string | null = null;
    let pendingClarification = false;
    let debugMode = false;
    let convo: ConversationContext = createContext();
    const askQ = (q: string) => new Promise<string>((res) => rl.question(q, (a) => res(a)));
    console.log(`Connected to merchant: ${merchantId}`);
    console.log('Welcome! Ask a question to get started. If I ask you to clarify, just type your answer. For other commands, type /help');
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
      if (line === 'scope') { await runNode([scopeCheckPath]); continue; }
      // If we have a pending clarification, accept a plain-text reply (or allow prefix 'answer ')
      if (lastRequestId && pendingClarification) {
        const answer = line.startsWith('answer ') ? line.slice('answer '.length).trim() : line;
        if (answer) {
          const args = [runRequestPath, '--id', lastRequestId, '--answer', answer];
          if (debugMode) args.push('--debug', 'true');
          const stop = debugMode ? () => {} : startSpinner('Continuing…');
          const res = await runNodeCapture(args, debugMode);
          if (!debugMode) stop();
          // Only treat as clarification answer if the last request is actually pending clarification
          if (/Clarification needed:/.test(res.stdout) || /pending_input/.test(res.stdout)) {
            // Still pending; show minimal prompt
            if (!debugMode) printOutcome(res.stdout, res.stderr, res.code);
          } else {
            // If failure without clarification, clear pending state to allow new questions
            if (!debugMode) printOutcome(res.stdout, res.stderr, res.code);
            if (!/Clarification needed:/.test(res.stdout)) { lastRequestId = null; pendingClarification = false; }
          }
          continue;
        }
      }
      // Treat as a fresh question
      {
        const intent = classifyIntent(line, convo.lastTurns[0]?.prompt);
        const args = [runRequestPath, '--merchant', merchantId, '--prompt', line];
        if (debugMode) args.push('--debug', 'true');
        const stop = debugMode ? () => {} : startSpinner('Working…');
        const res = await runNodeCapture(args, debugMode);
        if (!debugMode) stop();
        // Parse Request created: <id>
        const m = res.stdout.match(/Request created:\s+([0-9a-fA-F-]+)/);
        if (m && m[1]) lastRequestId = m[1];
        if (!debugMode) {
          const { showedClar } = printOutcome(res.stdout, res.stderr, res.code);
          // Clear lastRequestId on non-clarification errors to allow new questions
          if (!showedClar && (/Execution failed:/.test(res.stdout) || res.code !== 0)) {
            lastRequestId = null;
            pendingClarification = false;
          }
          if (/STATUS:\s+pending_input/.test(res.stdout)) pendingClarification = true;
          if (/STATUS:\s+done/.test(res.stdout) || /STATUS:\s+failed/.test(res.stdout)) pendingClarification = false;
        }
        // Update minimal context from output (best-effort)
        const dateMatch = res.stdout.match(/\((\d{4}-\d{2}-\d{2})\)/);
        const metric = /Total revenue/i.test(res.stdout) || /revenue/i.test(res.stdout) ? 'revenue' : (/tickets/i.test(res.stdout) ? 'tickets' : undefined);
        const turn = { prompt: line, metric, date: dateMatch ? { start: dateMatch[1], end: dateMatch[1] } : undefined };
        convo = updateContext(convo, turn);
      }
    }
    rl.close();
    process.exit(0);
  }

  if (cmd === 'ask') {
    // Map directly to run-request.ts with prompt + merchant and passthrough flags
    const args: string[] = [runRequestPath];
    // Reconstruct flags: expect first non-flag after 'ask' to be the prompt (if not provided with --prompt)
    // If user passed --prompt already, just pass through
    const hasPromptFlag = rest.some((r) => r === '--prompt' || r === '--p' || r === '--prompt');
    if (!hasPromptFlag) {
      const first = rest[0];
      if (first && !first.startsWith('--')) {
        args.push('--prompt', first);
        rest.shift();
      }
    }
    args.push(...rest);
    const code = await runNode(args);
    process.exit(code);
  }

  if (cmd === 'answer') {
    // tenzo answer <id> --answer "..."
    if (!rest[0] || rest[0].startsWith('--')) {
      console.error('Usage: tenzo answer <requestId> --answer "<text>"');
      process.exit(1);
    }
    const requestId = rest[0];
    const passthrough = rest.slice(1);
    const args = [runRequestPath, '--id', requestId, ...passthrough];
    const code = await runNode(args);
    process.exit(code);
  }

  if (cmd === 'scope') {
    const code = await runNode([scopeCheckPath]);
    process.exit(code);
  }

  console.error(`Unknown command: ${cmd}`);
  help();
  process.exit(1);
}

main();


