/**
 * Fetches all items from mapleland.gg and saves them to src/data/mapleland-items.json
 * Run with: npm run fetch-items
 */

import { writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = join(__dirname, '../src/data/mapleland-items.json');

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

async function fetchItems() {
  console.log('Fetching items from mapleland.gg...');

  const res = await fetch('https://mapleland.gg/api/items', { headers: BROWSER_HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const items = await res.json();
  console.log(`  Fetched ${items.length} items`);

  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });

  const output = {
    fetchedAt: new Date().toISOString(),
    count: items.length,
    items,
  };

  writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`  Saved to ${OUTPUT_PATH}`);
  console.log('Done.');
}

fetchItems().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
