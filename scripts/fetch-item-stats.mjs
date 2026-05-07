/**
 * Fetches item stats from maplestory.io for all items in mapleland-items.json
 * and saves enriched data to src/data/mapleland-items-enriched.json
 *
 * Rate-limiting strategy:
 *   - Concurrency: 3 requests in flight at once
 *   - 200ms gap between each request dispatch
 *   - Exponential backoff on 429/503 (up to 3 retries)
 *   - Progress checkpoint every 100 items (resume-safe)
 *
 * Run with: npm run fetch-item-stats
 * Estimated time: ~10-15 minutes for 2742 items
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH      = join(__dirname, '../src/data/mapleland-items.json');
const OUTPUT_PATH  = join(__dirname, '../src/data/mapleland-items-enriched.json');
const CHECKPOINT_PATH = join(__dirname, '../src/data/.fetch-checkpoint.json');

const API_BASE     = 'https://maplestory.io/api/GMS/62/item';
const CONCURRENCY  = 3;     // max parallel requests
const DELAY_MS     = 220;   // ms between each request dispatch
const RETRY_LIMIT  = 3;
const CHECKPOINT_EVERY = 100;

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

// Fields to extract from metaInfo
const REQ_FIELDS = ['reqLevelEquip', 'reqSTR', 'reqDEX', 'reqINT', 'reqLUK', 'reqJob', 'reqPOP'];
const INC_FIELDS = ['incSTR', 'incDEX', 'incINT', 'incLUK', 'incMAD', 'incPAD',
                    'incPDD', 'incMDD', 'incMHP', 'incMMP', 'incACC', 'incEVA',
                    'incSpeed', 'incJump', 'tuc'];

// ── Utilities ─────────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithRetry(url, attempt = 0) {
  try {
    const res = await fetch(url, { headers: HEADERS });

    if (res.status === 429 || res.status === 503) {
      if (attempt >= RETRY_LIMIT) return null;
      const wait = 2000 * Math.pow(2, attempt); // 2s, 4s, 8s
      console.warn(`  [${res.status}] rate limited — waiting ${wait}ms`);
      await sleep(wait);
      return fetchWithRetry(url, attempt + 1);
    }

    if (!res.ok) return null; // 404 or other — item not in DB

    const data = await res.json();
    return data;
  } catch {
    if (attempt >= RETRY_LIMIT) return null;
    await sleep(1000 * (attempt + 1));
    return fetchWithRetry(url, attempt + 1);
  }
}

function extractStats(data) {
  if (!data) return null;
  const meta = data.metaInfo ?? {};
  const type = data.typeInfo ?? {};

  const stats = {};

  for (const f of REQ_FIELDS) {
    const v = meta[f];
    if (v !== undefined && v !== 0 && v !== null) stats[f] = v;
  }
  for (const f of INC_FIELDS) {
    const v = meta[f];
    if (v !== undefined && v !== 0 && v !== null) stats[f] = v;
  }

  return {
    ...stats,
    category: type.subCategory ?? null,
    overallCategory: type.overallCategory ?? null,
  };
}

// ── Checkpoint helpers ────────────────────────────────────────────────────────

function loadCheckpoint() {
  if (!existsSync(CHECKPOINT_PATH)) return {};
  try { return JSON.parse(readFileSync(CHECKPOINT_PATH, 'utf-8')); }
  catch { return {}; }
}

function saveCheckpoint(done) {
  writeFileSync(CHECKPOINT_PATH, JSON.stringify(done), 'utf-8');
}

// ── Concurrency pool ──────────────────────────────────────────────────────────

async function runPool(tasks, concurrency, delayMs) {
  const results = new Array(tasks.length).fill(null);
  let index = 0;

  async function worker() {
    while (index < tasks.length) {
      const i = index++;
      results[i] = await tasks[i]();
      if (i < tasks.length - 1) await sleep(delayMs);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const db = JSON.parse(readFileSync(DB_PATH, 'utf-8'));
  const items = db.items;
  console.log(`Loaded ${items.length} items from local DB`);

  // Load checkpoint (previously fetched)
  const checkpoint = loadCheckpoint();
  console.log(`Checkpoint: ${Object.keys(checkpoint).length} items already fetched`);

  // Load existing output if present
  let enriched = {};
  if (existsSync(OUTPUT_PATH)) {
    try {
      const prev = JSON.parse(readFileSync(OUTPUT_PATH, 'utf-8'));
      if (prev.items) {
        prev.items.forEach((i) => { enriched[i.itemCode] = i; });
        console.log(`Loaded ${Object.keys(enriched).length} items from previous output`);
      }
    } catch { /* start fresh */ }
  }

  // Filter items we still need to fetch
  const todo = items.filter((i) => !checkpoint[i.itemCode]);
  console.log(`Need to fetch: ${todo.length} items`);
  console.log(`Estimated time at ${DELAY_MS}ms × ${CONCURRENCY} workers: ~${Math.round(todo.length * DELAY_MS / CONCURRENCY / 1000 / 60)} min\n`);

  let fetched = 0;
  let found = 0;
  let notFound = 0;

  // Process in chunks so we can checkpoint regularly
  const CHUNK = CHECKPOINT_EVERY;
  for (let start = 0; start < todo.length; start += CHUNK) {
    const chunk = todo.slice(start, start + CHUNK);

    const tasks = chunk.map((item) => async () => {
      const url = `${API_BASE}/${item.itemCode}`;
      const data = await fetchWithRetry(url);
      const stats = extractStats(data);

      if (stats) {
        enriched[item.itemCode] = { ...item, stats };
        found++;
      } else {
        enriched[item.itemCode] = { ...item, stats: null };
        notFound++;
      }
      checkpoint[item.itemCode] = true;
      fetched++;
      return null;
    });

    await runPool(tasks, CONCURRENCY, DELAY_MS);

    // Checkpoint + flush output
    saveCheckpoint(checkpoint);
    const outputItems = items.map((i) => enriched[i.itemCode] ?? i);
    writeFileSync(
      OUTPUT_PATH,
      JSON.stringify({ fetchedAt: new Date().toISOString(), count: outputItems.length, items: outputItems }, null, 2),
      'utf-8',
    );

    const pct = Math.round((fetched / todo.length) * 100);
    console.log(`[${pct}%] ${fetched}/${todo.length} — found: ${found}, not in DB: ${notFound}`);
  }

  // Clean up checkpoint on success
  try {
    const { unlinkSync } = await import('fs');
    unlinkSync(CHECKPOINT_PATH);
  } catch { /* ok */ }

  console.log(`\nDone! Saved to ${OUTPUT_PATH}`);
  console.log(`  Total: ${items.length}, Stats found: ${found}, Not in maplestory.io: ${notFound}`);
}

main().catch((err) => {
  console.error('\nFailed:', err.message);
  console.error('Checkpoint saved — re-run to resume from where it stopped.');
  process.exit(1);
});
