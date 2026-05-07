import { NextRequest, NextResponse } from 'next/server';
import { ItemCategory, MaplelandItem } from '@/types';
import { KOREAN_TO_ENGLISH } from '@/lib/categoryMap';
import { itemMatchScore } from '@/lib/search';
import itemDb from '@/data/mapleland-items-enriched.json';

const ALL_ITEMS = (itemDb as { items: MaplelandItem[] }).items;

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
  const cat = req.nextUrl.searchParams.get('cat') ?? '';
  if (!q) return NextResponse.json([]);

  const catFilter = cat && cat !== '전체'
    ? (KOREAN_TO_ENGLISH[cat as ItemCategory] ?? null)
    : null;

  const scored: { item: MaplelandItem; score: number }[] = [];

  for (const item of ALL_ITEMS) {
    if (catFilter && (item.stats?.category == null || !catFilter.includes(item.stats.category))) {
      continue;
    }
    const score = itemMatchScore(item.itemName ?? '', item.itemNameEn ?? '', q);
    if (score > 0) scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);

  return NextResponse.json(scored.slice(0, 30).map((s) => s.item));
}
