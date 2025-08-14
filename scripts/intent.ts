export type IntentType = 'NEW' | 'DRILL' | 'COMPARE';

export function classifyIntent(prompt: string, lastPrompt?: string): { type: IntentType; hints: { metric?: string }; confidence: number } {
  const p = (prompt || '').toLowerCase();
  const hints: { metric?: string } = {};
  if (/revenue|sales|takings|turnover/.test(p)) hints.metric = 'revenue';
  if (/tickets|transactions|checks/.test(p)) hints.metric = hints.metric || 'tickets';

  if (/compare|vs|versus|difference|diff|than last|than previous/.test(p)) {
    return { type: 'COMPARE', hints, confidence: 0.8 };
  }
  if (/break ?down|by location|by site|hourly|by hour|by day|drill( |-)?down/.test(p)) {
    return { type: 'DRILL', hints, confidence: 0.7 };
  }
  return { type: 'NEW', hints, confidence: 0.6 };
}


