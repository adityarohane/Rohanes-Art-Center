/**
 * Direct migration script for enquiry tables.
 * Uses SUPABASE_PROJECT_REF and DB_PASSWORD from .env.
 */
require('dotenv').config();
const { Client } = require('pg');
const fs = require('node:fs');
const path = require('node:path');

const ref = process.env.SUPABASE_PROJECT_REF;
const DB_PASSWORD = process.env.DB_PASSWORD;

if (!ref || !DB_PASSWORD) {
  console.error('Missing SUPABASE_PROJECT_REF or DB_PASSWORD in .env.');
  process.exit(1);
}

const connections = [
  { host: `db.${ref}.supabase.co`, port: 5432, user: 'postgres', database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 },
  { host: 'aws-0-ap-south-1.pooler.supabase.com', port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 },
  { host: 'aws-0-us-east-1.pooler.supabase.com', port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 },
  { host: 'aws-0-ap-south-1.pooler.supabase.com', port: 6543, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 },
  { host: 'aws-0-us-east-1.pooler.supabase.com', port: 6543, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 },
];

async function run() {
  console.log("🎨 Rohane's Art Center — Enquiry Tables Migration\n");
  
  let client = null;
  for (const cfg of connections) {
    process.stdout.write(`→ Trying ${cfg.host}:${cfg.port}... `);
    const c = new Client(cfg);
    try {
      await c.connect();
      console.log('✓ Connected!');
      client = c;
      break;
    } catch (e) {
      console.log(`✗ (${e.message.slice(0, 60)})`);
      try { await c.end(); } catch {}
    }
  }

  if (!client) {
    console.error('\n✗ All connections failed.');
    console.error('\nPlease run the SQL manually in the Supabase SQL Editor:');
    console.error('Open your Supabase project SQL Editor and run supabase/enquiry-tables.sql manually.');
    console.error('\nCopy the contents of: supabase/enquiry-tables.sql\n');
    process.exit(1);
  }

  try {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'enquiry-tables.sql'), 'utf8');
    console.log('\n→ Running enquiry-tables.sql...');
    await client.query(sql);
    console.log('✓ All enquiry tables created successfully!\n');

    const result = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE 'enquiry_%' ORDER BY table_name"
    );
    console.log('Enquiry tables now in database:');
    result.rows.forEach(r => console.log(`  ✓ ${r.table_name}`));
    console.log('\n✓ Done! Restart the server and test the enquiry forms.\n');
  } catch (err) {
    console.error('\n✗ SQL Error:', err.message);
    process.exit(1);
  } finally {
    try { await client.end(); } catch {}
  }
}

run();
