
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = "https://wdqwsmyrpkhytflgakkm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndkcXdzbXlycGtoeXRmbGdha2ttIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDkwNTExMDksImV4cCI6MjA2NDYyNzEwOX0.q_JU0fYQbIGPZ5MoJnAtZjhFVz9_qyP5JEUFVnVsR3k";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
