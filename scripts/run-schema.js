/**
 * Execute schema.sql against Supabase PostgreSQL using the DB password.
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

if (process.env.ALLOW_DESTRUCTIVE_SCHEMA_RESET !== 'true') {
  console.error('Refusing to drop existing tables. Set ALLOW_DESTRUCTIVE_SCHEMA_RESET=true only for a deliberate local reset.');
  process.exit(1);
}

// Try multiple connection approaches
const connections = [
  // Direct connection
  { host: `db.${ref}.supabase.co`, port: 5432, user: 'postgres', database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  // Pooler - session mode (various regions)
  { host: `aws-0-ap-south-1.pooler.supabase.com`, port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: `aws-0-us-east-1.pooler.supabase.com`, port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: `aws-0-us-west-1.pooler.supabase.com`, port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: `aws-0-ap-southeast-1.pooler.supabase.com`, port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: `aws-0-eu-west-1.pooler.supabase.com`, port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: `aws-0-eu-central-1.pooler.supabase.com`, port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  // Transaction mode pooler (port 6543)
  { host: `aws-0-ap-south-1.pooler.supabase.com`, port: 6543, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: `aws-0-us-east-1.pooler.supabase.com`, port: 6543, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
];

async function tryConnect(config) {
  const client = new Client({ ...config, connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    return client;
  } catch (e) {
    try { await client.end(); } catch {}
    return null;
  }
}

async function run() {
  console.log('🎨 Rohane\'s Art Center — Schema Setup\n');

  let client = null;
  for (const config of connections) {
    process.stdout.write(`→ Trying ${config.host}:${config.port} (${config.user})... `);
    client = await tryConnect(config);
    if (client) {
      console.log('✓ Connected!');
      break;
    }
    console.log('✗');
  }

  if (!client) {
    console.error('\n✗ Could not connect to any Supabase PostgreSQL endpoint.');
    process.exit(1);
  }

  try {
    // Drop existing incorrect tables
    console.log('\n→ Dropping existing tables...');
    await client.query(`
      DROP TABLE IF EXISTS public.orders CASCADE;
      DROP TABLE IF EXISTS public.enquiries CASCADE;
      DROP TABLE IF EXISTS public.paintings CASCADE;
      DROP TABLE IF EXISTS public.profiles CASCADE;
      DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
      DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
    `);
    console.log('✓ Old tables dropped');

    // Run the full correct schema
    console.log('\n→ Running schema.sql...');
    const schemaSQL = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'schema.sql'), 'utf8');
    await client.query(schemaSQL);
    console.log('✓ Schema created successfully!');

    // Verify
    const { rows } = await client.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);
    console.log('\nTables in public schema:');
    rows.forEach(r => console.log(`  • ${r.table_name}`));

    // Check columns on paintings
    const { rows: cols } = await client.query(`
      SELECT column_name, data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'paintings'
      ORDER BY ordinal_position;
    `);
    console.log('\nPaintings columns:');
    cols.forEach(c => console.log(`  • ${c.column_name} (${c.data_type})`));

  } catch (err) {
    console.error('\n✗ Error:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }

  console.log('\n✓ Done! Run `npm run migrate` next to seed the data.\n');
}

run();
