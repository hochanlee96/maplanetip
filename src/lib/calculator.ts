import { ItemData, ItemEquipResult, CalculationResult, HapmaBreakdown, CATEGORY_CONFIG } from '@/types';

interface CharacterInput {
  pureInt: number;
  pureLuk: number;
  characterLevel: number;
}

interface SkillInput {
  mapleHeroLevel: number;
  meditationLevel: number;
}

function getBasicStat(item: ItemData, key: string): number {
  return item.basicStats.find((s) => s.key === key)?.value ?? 0;
}

function getPotentialSum(item: ItemData, ...keys: string[]): number {
  return item.potentials
    .filter((p) => keys.includes(p.key))
    .reduce((sum, p) => sum + p.value, 0);
}

function getConflictIds(items: ItemData[]): Set<string> {
  const conflictIds = new Set<string>();
  const categoryCount = new Map<string, number>();
  const presentCategories = new Set(items.map((i) => i.category));

  for (const item of items) {
    const cfg = CATEGORY_CONFIG[item.category];
    const hasConflict = cfg.conflicts.some((c) => presentCategories.has(c));
    if (hasConflict) {
      conflictIds.add(item.id);
      continue;
    }
    const count = (categoryCount.get(item.category) ?? 0) + 1;
    categoryCount.set(item.category, count);
    if (count > cfg.maxCount) conflictIds.add(item.id);
  }

  return conflictIds;
}

export function calculate(
  character: CharacterInput,
  allItems: ItemData[],
  skills: SkillInput = { mapleHeroLevel: 0, meditationLevel: 0 },
): CalculationResult {
  const { pureInt, pureLuk, characterLevel } = character;
  const { mapleHeroLevel, meditationLevel } = skills;

  const mapleHeroPct = Math.floor(mapleHeroLevel * 0.4);

  const conflictIds = getConflictIds(allItems);
  const validItems = allItems.filter((i) => !conflictIds.has(i.id));

  const sorted = [...validItems].sort((a, b) => a.requiredLuk - b.requiredLuk);

  let cumulativeBasicLuk = 0;
  let cumulativePctLuk = 0;
  const equippedIds = new Set<string>();
  const resultMap = new Map<string, ItemEquipResult>();

  sorted.forEach((item, idx) => {
    const baseLuk = pureLuk + cumulativeBasicLuk;
    const lukAfterItemPct = baseLuk * (1 + cumulativePctLuk / 100);
    // Maple Hero adds pureLuk * pct% — not multiplied by item LUK %
    const mapleHeroLukBonus = pureLuk * (mapleHeroPct / 100);
    const effectiveLuk = lukAfterItemPct + mapleHeroLukBonus;
    // characterLevel === 0 means "not set" → skip level check
    const levelOk = characterLevel === 0 || item.reqLevelEquip == null || characterLevel >= item.reqLevelEquip;
    const canEquip = levelOk && Math.floor(effectiveLuk) >= item.requiredLuk;

    resultMap.set(item.id, {
      item,
      canEquip,
      requiredLuk: item.requiredLuk,
      effectiveLukAtCheck: effectiveLuk,
      order: idx + 1,
    });

    if (canEquip) {
      cumulativeBasicLuk += getBasicStat(item, 'incLUK') + getPotentialSum(item, 'flat_luk', 'flat_allstat');
      cumulativePctLuk += getPotentialSum(item, 'pct_luk', 'pct_allstat');
      equippedIds.add(item.id);
    }
  });

  const equipResults: ItemEquipResult[] = [
    ...allItems
      .filter((i) => !conflictIds.has(i.id))
      .map((i) => resultMap.get(i.id)!),
    ...allItems
      .filter((i) => conflictIds.has(i.id))
      .map((i, idx) => ({
        item: i,
        canEquip: false,
        requiredLuk: i.requiredLuk,
        effectiveLukAtCheck: 0,
        order: sorted.length + idx + 1,
      })),
  ];

  const equipped = validItems.filter((i) => equippedIds.has(i.id));

  // ── 합마 계산 ────────────────────────────────────────────────────────────────
  const basicIntFromItems = equipped.reduce((s, i) => s + getBasicStat(i, 'incINT'), 0);
  const potentialFlatIntFromItems = equipped.reduce((s, i) => s + getPotentialSum(i, 'flat_int', 'flat_allstat'), 0);
  const baseInt = pureInt + basicIntFromItems + potentialFlatIntFromItems;
  const totalPctInt = equipped.reduce((s, i) => s + getPotentialSum(i, 'pct_int', 'pct_allstat'), 0);
  const intAfterPct = Math.floor(baseInt * (1 + totalPctInt / 100));

  // 메이플 용사: 순인트에만 % 적용, 잠재% 영향 없음
  const mapleHeroBonusInt = Math.floor(pureInt * (mapleHeroPct / 100));
  const intAfterMapleHero = intAfterPct + mapleHeroBonusInt;

  const totalMagicAtkFlat = equipped.reduce((s, i) => s + getBasicStat(i, 'incMAD'), 0);
  const hapmaBeforeMagicPct = intAfterMapleHero + totalMagicAtkFlat;
  const totalMagicAtkPct = equipped.reduce((s, i) => s + getPotentialSum(i, 'pct_mad'), 0);
  const hapmaAfterMagicPct = Math.floor(hapmaBeforeMagicPct * (1 + totalMagicAtkPct / 100));

  // 메디테이션: 최종 합마에 레벨만큼 마력 추가
  const finalHapma = hapmaAfterMagicPct + meditationLevel;

  const hapmaBreakdown: HapmaBreakdown = {
    pureInt,
    basicIntFromItems,
    potentialFlatIntFromItems,
    baseInt,
    totalPctInt,
    intAfterPct,
    mapleHeroLevel,
    mapleHeroPct,
    mapleHeroBonusInt,
    intAfterMapleHero,
    totalMagicAtkFlat,
    hapmaBeforeMagicPct,
    totalMagicAtkPct,
    hapmaAfterMagicPct,
    meditationLevel,
    finalHapma,
  };

  return { equipResults, hapmaBreakdown, equippedIds, conflictIds };
}
