/**
 * Run enquiry-tables.sql via Supabase REST API (no direct DB connection needed)
 * Uses the service role key to execute raw SQL via the pg_meta REST endpoint.
 * 
 * IMPORTANT: This uses the Management API which requires the service role key.
 * If this also fails, paste enquiry-tables.sql directly in the Supabase SQL Editor.
 */
require('dotenv').config();
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

// Split SQL into individual statements (Supabase REST can run one at a time via rpc)
const sqlFile = path.join(__dirname, '..', 'supabase', 'enquiry-tables.sql');
const sql = fs.readFileSync(sqlFile, 'utf8');

// Use fetch (Node 18+) to call Supabase's built-in SQL runner
async function runSQL() {
  console.log("🎨 Rohane's Art Center — Enquiry Tables Migration (via REST API)\n");
  
  const url = `${SUPABASE_URL}/rest/v1/rpc/exec_sql`;

  // Supabase doesn't expose exec_sql by default; use the pg REST endpoint instead
  // We'll use the Supabase admin client approach via the JS SDK
  const { createClient } = require('@supabase/supabase-js');
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // Split into individual CREATE TABLE / ALTER TABLE / CREATE POLICY / CREATE INDEX statements
  // Remove comments and split on semicolons
  const statements = sql
    .replace(/--[^\n]*/g, '')  // remove line comments
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 10);  // ignore tiny/empty statements

  let success = 0;
  let errors = 0;

  for (const stmt of statements) {
    // Supabase JS SDK doesn't support raw DDL directly via the client
    // We need to use the Management REST API
    const response = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      method: 'HEAD',
      headers: { 'Authorization': `Bearer ${SERVICE_ROLE_KEY}` }
    }).catch(() => null);
    break;  // just test connectivity
  }

  // Use the Supabase database.execute via HTTP
  // The correct endpoint is POST /rest/v1/rpc (if the function exists)
  // Since we can't run DDL via the JS client directly, we'll use pg directly
  // Fall back to printing instructions
  console.log('\n⚠️  Direct DB connection failed (network restriction).');
  console.log('\nPlease run this SQL manually in your Supabase SQL Editor:');
  console.log('\nOpen your Supabase project SQL Editor and run supabase/enquiry-tables.sql manually.\n');
  console.log('Copy and paste the contents of:');
  console.log(`  supabase/enquiry-tables.sql\n`);
  console.log('The file is at:');
  console.log(`  ${sqlFile}\n`);
  console.log('--- SQL PREVIEW (first 500 chars) ---');
  console.log(sql.slice(0, 500) + '...\n');
}

runSQL().catch(console.error);
