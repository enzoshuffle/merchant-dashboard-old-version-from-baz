export type TurnSummary = {
  prompt: string;
  metric?: string;
  date?: { start?: string; end?: string };
  locations?: string[];
  label?: string;
};

export type ConversationContext = {
  lastTurns: TurnSummary[];
  active: { metric?: string; date?: { start?: string; end?: string }; locations?: string[] };
};

export function createContext(): ConversationContext {
  return { lastTurns: [], active: {} };
}

export function updateContext(ctx: ConversationContext, turn: TurnSummary): ConversationContext {
  const next: ConversationContext = {
    lastTurns: [turn, ...ctx.lastTurns].slice(0, 3),
    active: {
      metric: turn.metric || ctx.active.metric,
      date: turn.date || ctx.active.date,
      locations: turn.locations || ctx.active.locations,
    },
  };
  return next;
}


