import { createClient } from '@supabase/supabase-js';
import { encryptString, decryptString } from './crypto';

export interface StoredTokens {
  access_token: string;
  refresh_token: string;
  expires_at: string; // ISO string
  scope?: string;
}

const PROVIDER = 'tenzo';
const TENANT_ID = 'default';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

function getClients() {
  const url = requireEnv('SUPABASE_URL');
  const serviceKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, serviceKey);
}

export async function writeTokens(tokens: StoredTokens): Promise<void> {
  const supabase = getClients();
  const key = requireEnv('TOKEN_ENCRYPTION_KEY');
  const access_token_enc = encryptString(tokens.access_token, key);
  const refresh_token_enc = encryptString(tokens.refresh_token, key);

  const { error } = await supabase
    .from('tenzo_tokens')
    .upsert({
      provider: PROVIDER,
      tenant_id: TENANT_ID,
      access_token_enc,
      refresh_token_enc,
      expires_at: tokens.expires_at,
      scope: tokens.scope ?? null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'provider,tenant_id' });

  if (error) throw error;
}

export async function readTokens(): Promise<StoredTokens | null> {
  const supabase = getClients();
  const key = requireEnv('TOKEN_ENCRYPTION_KEY');
  const { data, error } = await supabase
    .from('tenzo_tokens')
    .select('*')
    .eq('provider', PROVIDER)
    .eq('tenant_id', TENANT_ID)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return {
    access_token: decryptString(data.access_token_enc, key),
    refresh_token: decryptString(data.refresh_token_enc, key),
    expires_at: data.expires_at,
    scope: data.scope ?? undefined,
  };
}


