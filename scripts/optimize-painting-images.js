require('dotenv').config();

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { supabaseAdmin } = require('../lib/supabase');

const MAX_SIDE = 1600;
const WEBP_QUALITY = 74;
const THUMB_SIDE = 420;
const THUMB_QUALITY = 58;
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rohanes-paintings-'));

function storedImages(value) {
  const text = String(value ?? '').trim();
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.images)) return { images: parsed.images, soldOut: Boolean(parsed.soldOut) };
    } catch {}
  }
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return { images: parsed, soldOut: false };
    } catch {}
  }
  return { images: text ? [text] : [], soldOut: false };
}

function optimiseDataUrl(value, index, maxSide = MAX_SIDE, quality = WEBP_QUALITY) {
  const match = String(value || '').match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return value;

  const input = path.join(workDir, `${index}.input`);
  const output = path.join(workDir, `${index}.webp`);
  fs.writeFileSync(input, Buffer.from(match[2].replace(/\s/g, ''), 'base64'));
  execFileSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', input,
    '-vf', `scale=${maxSide}:${maxSide}:force_original_aspect_ratio=decrease`,
    '-frames:v', '1', '-an',
    '-c:v', 'libwebp', '-q:v', String(quality), '-compression_level', '6',
    output,
  ]);
  return `data:image/webp;base64,${fs.readFileSync(output).toString('base64')}`;
}

async function main() {
  const { data: rows, error } = await supabaseAdmin.from('paintings').select('id,image');
  if (error) throw error;

  let before = 0;
  let after = 0;
  let converted = 0;
  let imageIndex = 0;

  for (const row of rows || []) {
    const parsed = storedImages(row.image);
    const original = String(row.image || '');
    const images = parsed.images.map(image => {
      const next = /^data:image\/webp;base64,/i.test(String(image)) ? image : optimiseDataUrl(image, imageIndex++);
      if (next !== image) converted += 1;
      return next;
    });
    const thumbs = images.map(image => optimiseDataUrl(image, imageIndex++, THUMB_SIDE, THUMB_QUALITY));
    const nextValue = JSON.stringify({ images, thumbs, soldOut: parsed.soldOut });
    before += Buffer.byteLength(original);
    after += Buffer.byteLength(nextValue);

    if (nextValue !== original) {
      const result = await supabaseAdmin.from('paintings').update({ image: nextValue }).eq('id', row.id);
      if (result.error) throw result.error;
    }
  }

  fs.rmSync(workDir, { recursive: true, force: true });
  console.log(JSON.stringify({ rows: rows?.length || 0, converted, beforeMB: (before / 1024 / 1024).toFixed(2), afterMB: (after / 1024 / 1024).toFixed(2), savedPercent: before ? Math.round((1 - after / before) * 100) : 0 }));
}

main().catch(error => {
  try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  console.error(error.message);
  process.exit(1);
});
