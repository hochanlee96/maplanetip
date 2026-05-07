// Korean-aware item search utilities

const CHOSUNG_LIST = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'] as const;
const CONSONANT_SET = new Set<string>(CHOSUNG_LIST);

function toChosung(str: string): string {
  return [...str].map((ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      return CHOSUNG_LIST[Math.floor((code - 0xac00) / (21 * 28))];
    }
    return ch;
  }).join('');
}

function isChosungQuery(str: string): boolean {
  return str.length > 0 && [...str].every((ch) => CONSONANT_SET.has(ch));
}

// First character of each whitespace-separated word: "자쿰의 투구" → "자투"
function wordInitials(name: string): string {
  return name.trim().split(/\s+/).map((w) => w[0] ?? '').join('');
}

// Query chars must appear in order within the name (spaces stripped).
// "하어링" matches "하프 이어링" → "하프이어링"
function isSubsequence(query: string, name: string): boolean {
  const text = name.replace(/\s+/g, '');
  let qi = 0;
  for (let i = 0; i < text.length && qi < query.length; i++) {
    if (text[i] === query[qi]) qi++;
  }
  return qi === query.length;
}

/**
 * Returns a match score > 0 if the item name matches the query.
 * Higher = better match.
 *   4 — exact substring in name
 *   3 — exact substring in English name
 *   2 — word-initials or subsequence match  (자투, 하어링 → …)
 *   1 — chosung match                       (ㅈㅌ → …)
 *   0 — no match
 */
export function itemMatchScore(
  koreanName: string,
  englishName: string,
  query: string,
): number {
  if (!query) return 4;
  const q = query.trim().toLowerCase();
  if (!q) return 4;

  const name = koreanName.toLowerCase();

  if (name.includes(q)) return 4;
  if (englishName.toLowerCase().includes(q)) return 3;

  const initials = wordInitials(koreanName).toLowerCase();
  if (initials.includes(q) || isSubsequence(q, name)) return 2;

  if (isChosungQuery(q)) {
    const nameChosung = toChosung(name);
    if (nameChosung.includes(q)) return 1;
  }

  return 0;
}
