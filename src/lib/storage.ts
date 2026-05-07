import { Build, ItemData, LibraryItem } from '@/types';

const KEYS = {
  current: 'maplanetip_current',
  builds: 'maplanetip_builds',
  library: 'maplanetip_library',
  version: 'maplanetip_version',
} as const;

const CURRENT_VERSION = 'v4';

function migrateItem(item: ItemData): ItemData {
  if ((item.category as string) === '칭호') return { ...item, category: '훈장' };
  return item;
}

function ensureVersion() {
  if (typeof window === 'undefined') return;
  const stored = localStorage.getItem(KEYS.version);
  if (stored === CURRENT_VERSION) return;

  if (stored === 'v3') {
    // Migrate 칭호 → 훈장 in current state and builds
    try {
      const cur = localStorage.getItem(KEYS.current);
      if (cur) {
        const parsed = JSON.parse(cur);
        if (parsed.items) parsed.items = parsed.items.map(migrateItem);
        localStorage.setItem(KEYS.current, JSON.stringify(parsed));
      }
      const lib = localStorage.getItem(KEYS.library);
      if (lib) {
        const parsed: ItemData[] = JSON.parse(lib);
        localStorage.setItem(KEYS.library, JSON.stringify(parsed.map(migrateItem)));
      }
      const blds = localStorage.getItem(KEYS.builds);
      if (blds) {
        const parsed: Build[] = JSON.parse(blds);
        parsed.forEach((b) => { b.items = b.items.map(migrateItem); });
        localStorage.setItem(KEYS.builds, JSON.stringify(parsed));
      }
    } catch { /* ignore */ }
  } else {
    localStorage.removeItem(KEYS.current);
    localStorage.removeItem(KEYS.builds);
    localStorage.removeItem(KEYS.library);
  }
  localStorage.setItem(KEYS.version, CURRENT_VERSION);
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function load<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked — silently skip
  }
}

// ── Current state ─────────────────────────────────────────────────────────────
export interface CurrentState {
  pureInt: number;
  pureLuk: number;
  items: ItemData[];
  mapleHeroLevel: number;
  meditationLevel: number;
  characterLevel: number;
}

export const currentState = {
  load: () => {
    ensureVersion();
    return load<CurrentState>(KEYS.current, { pureInt: 0, pureLuk: 0, items: [], mapleHeroLevel: 0, meditationLevel: 0, characterLevel: 0 });
  },
  save: (state: CurrentState) => save(KEYS.current, state),
};

// ── Named builds ──────────────────────────────────────────────────────────────
export const builds = {
  load: () => load<Build[]>(KEYS.builds, []),

  save: (build: Build) => {
    const all = builds.load();
    const idx = all.findIndex((b) => b.id === build.id);
    if (idx >= 0) all[idx] = build;
    else all.unshift(build);
    save(KEYS.builds, all);
  },

  remove: (id: string) => {
    const all = builds.load().filter((b) => b.id !== id);
    save(KEYS.builds, all);
  },
};

// ── Individual item library ───────────────────────────────────────────────────
export const library = {
  load: () => load<LibraryItem[]>(KEYS.library, []),

  save: (item: ItemData) => {
    const all = library.load();
    const idx = all.findIndex((i) => i.id === item.id);
    const entry: LibraryItem = { ...item, savedAt: Date.now() };
    if (idx >= 0) all[idx] = entry;
    else all.unshift(entry);
    save(KEYS.library, all);
  },

  remove: (id: string) => {
    const all = library.load().filter((i) => i.id !== id);
    save(KEYS.library, all);
  },
};
