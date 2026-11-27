const { createClient } = require("@supabase/supabase-js");

// SUPABASE_URL debe ser SOLO la base: https://xxxx.supabase.co  (sin /rest/v1/)
const url = (process.env.SUPABASE_URL || "").replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
const key = process.env.SUPABASE_KEY;

if (!url || !key) {
  throw new Error("Faltan SUPABASE_URL o SUPABASE_KEY en el archivo .env");
}

module.exports = createClient(url, key, { auth: { persistSession: false } });
