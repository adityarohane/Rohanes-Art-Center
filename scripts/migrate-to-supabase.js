/**
 * One-time migration script: flat-file JSON → Supabase
 *
 * Reads data/rohanes-art-center.json and inserts all records into
 * the Supabase PostgreSQL tables.
 *
 * Usage:
 *   node scripts/migrate-to-supabase.js
 *
 * "scripts": {
 *   "start": "node server.js",
 *   "dev": "node --watch server.js",
 *   "migrate": "node scripts/migrate-to-supabase.js",
 *   "patch-schema": "node scripts/patch-schema.js"
 * },
 *
 * Prerequisites:
 *   1. .env is set up with SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
 *   2. supabase/schema.sql has been run in the Supabase SQL Editor
 *   3. data/rohanes-art-center.json exists
 */

require('dotenv').config();

const fs = require('node:fs/promises');
const path = require('node:path');
const { supabaseAdmin } = require('../lib/supabase');

const DATA_FILE = path.join(__dirname, '..', 'data', 'rohanes-art-center.json');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Missing ADMIN_EMAIL or ADMIN_PASSWORD in .env.');
  process.exit(1);
}

async function migrate() {
  console.log('\n🎨 Rohane\'s Art Center — Migration to Supabase\n');

  // ── 1. Read the flat-file store ──────────────────────────

  let store;
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    store = JSON.parse(raw);
    console.log('✓ Read data file');
  } catch (err) {
    console.error('✗ Could not read', DATA_FILE);
    console.error('  ', err.message);
    process.exit(1);
  }

  // ── 2. Create admin user in Supabase Auth ────────────────

  const adminName = store.users?.find(u => u.role === 'admin')?.name || "Rohane's Art Center Admin";

  console.log(`\n→ Creating admin user: ${ADMIN_EMAIL}`);
  const { data: adminAuth, error: adminError } = await supabaseAdmin.auth.admin.createUser({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    email_confirm: true,
    user_metadata: { name: adminName, role: 'admin' },
  });

  if (adminError) {
    if (adminError.message?.includes('already been registered')) {
      console.log('  (admin user already exists — skipping)');
    } else {
      console.error('✗ Could not create admin:', adminError.message);
    }
  } else {
    console.log('✓ Admin user created:', adminAuth.user.id);
  }

  // ── 3. Migrate paintings ─────────────────────────────────

  const paintings = (store.paintings || []).map(p => ({
    id: p.id,
    title: p.title || '',
    description: p.description || '',
    size: p.size || '',
    medium: p.medium || '',
    price: Number(p.price) || 0,
    image: p.image || '/assets/portfolio-artwork.jpeg',
    position: p.position || '50% 50%',
    category: p.category || 'Canvas painting',
    created_at: new Date().toISOString(),
  }));

  if (paintings.length) {
    console.log(`\n→ Migrating ${paintings.length} paintings...`);
    const { error } = await supabaseAdmin
      .from('paintings')
      .upsert(paintings, { onConflict: 'id' });

    if (error) {
      console.error('✗ Paintings migration failed:', error.message);
    } else {
      console.log(`✓ ${paintings.length} paintings migrated`);
    }
  }

  // ── 4. Migrate enquiries → per-service tables ───────────────

  const enquiries = store.enquiries || [];
  if (enquiries.length) {
    console.log(`\n→ Migrating ${enquiries.length} enquiries to per-service tables...`);

    // Map service name → table name and payload builder
    const serviceMap = {
      'Painting classes': {
        table: 'enquiry_painting_classes',
        build: (e) => ({
          id: e.id,
          user_id: null,
          name: e.name || '',
          phone: e.phone || '',
          email: e.email || '',
          preferred_batch: e.details?.ageGroup || '',
          message: e.details?.message || '',
          status: e.status || 'New',
          created_at: e.createdAt || new Date().toISOString(),
        }),
      },
      'Custom portrait': {
        table: 'enquiry_custom_portraits',
        build: (e) => ({
          id: e.id,
          user_id: null,
          name: e.name || '',
          phone: e.phone || '',
          email: e.email || '',
          size_style: e.details?.preference || '',
          budget: e.details?.budget || '',
          reference_image: e.referenceImage || '',
          status: e.status || 'New',
          created_at: e.createdAt || new Date().toISOString(),
        }),
      },
      'Wall mural': {
        table: 'enquiry_wall_murals',
        build: (e) => ({
          id: e.id,
          user_id: null,
          name: e.name || '',
          phone: e.phone || '',
          email: e.email || '',
          location: e.details?.location || '',
          description: e.details?.message || '',
          photos: e.referenceImage || '',
          status: e.status || 'New',
          created_at: e.createdAt || new Date().toISOString(),
        }),
      },
      'Idol painting': {
        table: 'enquiry_idol_paintings',
        build: (e) => ({
          id: e.id,
          user_id: null,
          name: e.name || '',
          phone: e.phone || '',
          email: e.email || '',
          idol_type: e.details?.idolType || '',
          size: e.details?.size || '',
          needed_by_date: e.details?.timeline || '',
          status: e.status || 'New',
          created_at: e.createdAt || new Date().toISOString(),
        }),
      },
      'Mehendi booking': {
        table: 'enquiry_mehendi_bookings',
        build: (e) => ({
          id: e.id,
          user_id: null,
          name: e.name || '',
          phone: e.phone || '',
          email: e.email || '',
          event_date: e.details?.eventDate || '',
          group_size: e.details?.people || '',
          design_preference: e.details?.preference || '',
          status: e.status || 'New',
          created_at: e.createdAt || new Date().toISOString(),
        }),
      },
      'Custom painting': {
        table: 'enquiry_custom_paintings',
        build: (e) => ({
          id: e.id,
          user_id: null,
          name: e.name || '',
          phone: e.phone || '',
          email: e.email || '',
          size: e.details?.size || '',
          budget_range: e.details?.budget || '',
          description_theme: e.details?.message || '',
          reference_image: e.referenceImage || '',
          status: e.status || 'New',
          created_at: e.createdAt || new Date().toISOString(),
        }),
      },
    };

    let migrated = 0;
    let skipped = 0;
    for (const e of enquiries) {
      const mapping = serviceMap[e.service];
      if (!mapping) {
        console.log(`  ⚠ Unknown service "${e.service}" — skipping enquiry ${e.id}`);
        skipped++;
        continue;
      }
      const payload = mapping.build(e);
      const { error } = await supabaseAdmin
        .from(mapping.table)
        .upsert(payload, { onConflict: 'id' });
      if (error) {
        console.error(`  ✗ Failed to migrate enquiry ${e.id}:`, error.message);
        skipped++;
      } else {
        migrated++;
      }
    }
    console.log(`✓ ${migrated} enquiries migrated, ${skipped} skipped`);
  }

  // ── 5. Migrate orders ────────────────────────────────────

  // Note: orders require a valid user_id (FK to profiles), so we can only
  // migrate orders if we can match the old userId to a new Supabase user.
  // Since passwords can't be migrated, old customer accounts won't exist.
  // We'll skip orders with unmappable user IDs.

  const orders = store.orders || [];
  if (orders.length) {
    console.log(`\n→ ${orders.length} orders found — skipping (old user IDs can't map to Supabase UUIDs)`);
    console.log('  Customers will need to re-register and place new orders.');
  }

  // ── Done ─────────────────────────────────────────────────

  console.log('\n────────────────────────────────────');
  console.log('Migration complete!');
  console.log('');
  console.log('Summary:');
  console.log(`  Admin user:  ${ADMIN_EMAIL}`);
  console.log(`  Paintings:   ${paintings.length} migrated`);
  console.log(`  Enquiries:   ${enquiries.length} migrated to per-service tables`);
  console.log(`  Orders:      ${orders.length} skipped (user ID mismatch)`);
  console.log(`  Old users:   ${(store.users || []).length} (passwords can't be migrated — users must re-register)`);
  console.log('');
  console.log('Next steps:');
  console.log('  1. Verify data in your Supabase dashboard');
  console.log('  2. Start the server: npm run dev');
  console.log('  3. Sign in as admin with the credentials in .env');
  console.log('────────────────────────────────────\n');
}

migrate().catch((err) => {
  console.error('\n✗ Migration failed:', err);
  process.exit(1);
});
