// ── Categories ────────────────────────────────────────────────────────────────
export const ALL_CATEGORIES = [
  '훈장', '모자', '귀고리', '얼굴장식', '눈장식',
  '펜던트', '반지', '벨트', '망토', '전신',
  '상의', '하의', '장갑', '신발', '무기', '방패', '어깨장식',
] as const;

export type ItemCategory = (typeof ALL_CATEGORIES)[number];

export interface CategoryConfig {
  icon: string;
  maxCount: number;
  hasPotential: boolean;
  hasMagicAtk: boolean;
  conflicts: ItemCategory[];
}

export const CATEGORY_CONFIG: Record<ItemCategory, CategoryConfig> = {
  훈장:    { icon: '🏷', maxCount: 1, hasPotential: false, hasMagicAtk: false, conflicts: [] },
  모자:    { icon: '🎩', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  귀고리:  { icon: '💎', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  얼굴장식:{ icon: '🎭', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  눈장식:  { icon: '👓', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  펜던트:  { icon: '📿', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  반지:    { icon: '💍', maxCount: 4, hasPotential: false, hasMagicAtk: false, conflicts: [] },
  벨트:    { icon: '🪢', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  망토:    { icon: '🧣', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  전신:    { icon: '👘', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: ['상의', '하의'] },
  상의:    { icon: '👕', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: ['전신'] },
  하의:    { icon: '👖', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: ['전신'] },
  장갑:    { icon: '🧤', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  신발:    { icon: '👟', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  무기:    { icon: '⚡', maxCount: 1, hasPotential: true,  hasMagicAtk: true,  conflicts: [] },
  방패:    { icon: '🛡', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
  어깨장식:{ icon: '🦺', maxCount: 1, hasPotential: true,  hasMagicAtk: false, conflicts: [] },
};

// ── Basic stat definitions ────────────────────────────────────────────────────

export const BASIC_STAT_DEFS = [
  { key: 'incSTR',   label: 'STR' },
  { key: 'incDEX',   label: 'DEX' },
  { key: 'incINT',   label: 'INT' },
  { key: 'incLUK',   label: 'LUK' },
  { key: 'incPAD',   label: '공격력' },
  { key: 'incMAD',   label: '마력' },
  { key: 'incPDD',   label: '물리방어력' },
  { key: 'incMDD',   label: '마법방어력' },
  { key: 'incMHP',   label: '최대HP' },
  { key: 'incMMP',   label: '최대MP' },
  { key: 'incACC',   label: '명중' },
  { key: 'incEVA',   label: '회피' },
  { key: 'incSpeed', label: '이동속도' },
  { key: 'incJump',  label: '점프력' },
  { key: 'tuc',      label: '업그레이드 가능 횟수' },
] as const;

export type BasicStatKey = (typeof BASIC_STAT_DEFS)[number]['key'];

export interface BasicStatEntry {
  key: string;   // BasicStatKey or 'custom_xxx'
  label: string;
  value: number;
}

// ── Potential option definitions ──────────────────────────────────────────────

export const POTENTIAL_DEFS = [
  // ── 수식에 반영 ─────────────────────────────
  { key: 'pct_int',  label: 'INT %',    affectsFormula: true,  pct: true  },
  { key: 'pct_luk',  label: 'LUK %',   affectsFormula: true,  pct: true  },
  { key: 'pct_mad',  label: '마력 %',   affectsFormula: true,  pct: true  },
  { key: 'flat_int', label: 'INT',      affectsFormula: true,  pct: false },
  { key: 'flat_luk', label: 'LUK',      affectsFormula: true,  pct: false },
  { key: 'flat_mad', label: '마력',     affectsFormula: true,  pct: false },
  // ── 수식 미반영 ─────────────────────────────
  { key: 'pct_allstat',    label: '올스탯 %',        affectsFormula: true,  pct: true  },
  { key: 'flat_allstat',   label: '올스탯',          affectsFormula: true,  pct: false },
  { key: 'pct_str',        label: 'STR %',          affectsFormula: false, pct: true  },
  { key: 'pct_dex',        label: 'DEX %',           affectsFormula: false, pct: true  },
  { key: 'flat_str',       label: 'STR',             affectsFormula: false, pct: false },
  { key: 'flat_dex',       label: 'DEX',             affectsFormula: false, pct: false },
  { key: 'pct_atk',        label: '공격력 %',        affectsFormula: false, pct: true  },
  { key: 'flat_atk',       label: '공격력',          affectsFormula: false, pct: false },
  { key: 'pct_maxhp',      label: '최대HP %',        affectsFormula: false, pct: true  },
  { key: 'flat_maxhp',     label: '최대HP',          affectsFormula: false, pct: false },
  { key: 'pct_maxmp',      label: '최대MP %',        affectsFormula: false, pct: true  },
  { key: 'flat_maxmp',     label: '최대MP',          affectsFormula: false, pct: false },
  { key: 'pct_boss',       label: '보스 데미지 %',   affectsFormula: false, pct: true  },
  { key: 'pct_def_ignore', label: '방어율 무시 %',   affectsFormula: false, pct: true  },
  { key: 'pct_crit',       label: '크리티컬 확률 %', affectsFormula: false, pct: true  },
  { key: 'pct_exp',        label: '경험치 획득 %',   affectsFormula: false, pct: true  },
  { key: 'pct_drop',       label: '아이템 드롭률 %', affectsFormula: false, pct: true  },
  { key: 'pct_meso',       label: '메소 획득량 %',   affectsFormula: false, pct: true  },
  { key: 'flat_speed',     label: '이동속도',        affectsFormula: false, pct: false },
  { key: 'flat_jump',      label: '점프력',          affectsFormula: false, pct: false },
  { key: 'flat_def',       label: '방어력',          affectsFormula: false, pct: false },
  { key: 'flat_acc',       label: '명중',            affectsFormula: false, pct: false },
  { key: 'skill_cd',       label: '스킬 쿨타임 감소 (초)', affectsFormula: false, pct: false },
  { key: 'skill_lv',       label: '스킬 레벨 +1',   affectsFormula: false, pct: false },
] as const;

export type PotentialKey = (typeof POTENTIAL_DEFS)[number]['key'];

export interface PotentialLine {
  key: string;   // PotentialKey or '__custom__'
  label: string; // derived from POTENTIAL_DEFS for known keys; user-defined for custom
  value: number;
}

// ── Item ──────────────────────────────────────────────────────────────────────

export interface ItemData {
  id: string;
  name: string;
  alias?: string;
  category: ItemCategory;
  // Requirements (separate section in UI)
  requiredLuk: number;        // used in equip-sequence formula
  reqLevelEquip?: number;     // display only
  // Stats
  basicStats: BasicStatEntry[];
  potentials: PotentialLine[]; // max 3
  // Meta
  imageUrl?: string;
  maplelandCode?: number;
}

// ── Library ───────────────────────────────────────────────────────────────────
export type LibraryItem = ItemData & { savedAt: number };

// ── Build ─────────────────────────────────────────────────────────────────────
export interface Build {
  id: string;
  name: string;
  pureInt: number;
  pureLuk: number;
  characterLevel: number;
  items: ItemData[];
  mapleHeroLevel: number;
  meditationLevel: number;
  updatedAt: number;
}

// ── Calculator Output ─────────────────────────────────────────────────────────
export interface ItemEquipResult {
  item: ItemData;
  canEquip: boolean;
  requiredLuk: number;
  effectiveLukAtCheck: number;
  order: number;
}

export interface HapmaBreakdown {
  pureInt: number;
  basicIntFromItems: number;
  potentialFlatIntFromItems: number;
  baseInt: number;
  totalPctInt: number;
  intAfterPct: number;
  // Maple Hero
  mapleHeroLevel: number;
  mapleHeroPct: number;
  mapleHeroBonusInt: number;
  intAfterMapleHero: number;
  // Magic attack
  totalMagicAtkFlat: number;
  hapmaBeforeMagicPct: number;
  totalMagicAtkPct: number;
  hapmaAfterMagicPct: number;
  // Meditation
  meditationLevel: number;
  finalHapma: number;
}

export interface CalculationResult {
  equipResults: ItemEquipResult[];
  hapmaBreakdown: HapmaBreakdown;
  equippedIds: Set<string>;
  conflictIds: Set<string>;
}

// ── Marginal Analysis ────────────────────────────────────────────────────────
export interface MarginalInfo {
  gainLevelUp: number;  // pureInt +5
  gainIntPct: number;   // INT +1%
  gainMadFlat: number;  // 마력 +1
  gainMadPct: number;   // 마력 +1%
}

// ── Over/Under-LUK Analysis ───────────────────────────────────────────────────
export type OverLukInfo =
  | {
      hasLukShortage: true;
      underItems: Array<{
        name: string;
        category: string;
        requiredLuk: number;
        effectiveLukAtCheck: number;
      }>;
      minLukToEquipAll: number;
      additionalLukNeeded: number;
    }
  | {
      hasLukShortage: false;
      minLuk: number;
      overLuk: number;
      optPureInt: number;
      optPureLuk: number;
      optHapma: number;
      hapmaGain: number;
    };

// ── Mapleland Search ──────────────────────────────────────────────────────────
export interface ItemStats {
  reqLevelEquip?: number;
  reqSTR?: number; reqDEX?: number; reqINT?: number; reqLUK?: number; reqJob?: number;
  incSTR?: number; incDEX?: number; incINT?: number; incLUK?: number;
  incPAD?: number; incMAD?: number; incPDD?: number; incMDD?: number;
  incMHP?: number; incMMP?: number; incACC?: number; incEVA?: number;
  incSpeed?: number; incJump?: number; tuc?: number;
  category?: string;
  overallCategory?: string;
}

export interface MaplelandItem {
  itemCode: number;
  itemName: string;
  itemNameEn: string;
  stats?: ItemStats | null;
  imageUrl?: string;
}
