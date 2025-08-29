
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = "https://tlxjklxgxnpkotelozsp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable__8Ty_UnwzMxC0xtr8Vs8aA_GwG5fpH_";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
