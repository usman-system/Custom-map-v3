// ============================================
// SUPABASE CONNECTION
// This file creates the connection to our
// cloud database (Supabase).
// Think of it as dialing a phone number -
// we set it up once and use it everywhere.
// ============================================

import { createClient } from '@supabase/supabase-js';

// Read the Supabase URL and key from our
// .env file (the secure settings file)
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

// Create and export the Supabase client
// This is what other files use to talk
// to the cloud database
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
