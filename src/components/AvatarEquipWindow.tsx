'use client';

import { ItemCategory, ItemData, CalculationResult, POTENTIAL_DEFS } from '@/types';
import { cn } from '@/lib/utils';
import Image from 'next/image';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';

// ── Default images ─────────────────────────────────────────────────────────────

const DEFAULT_IMAGE: Partial<Record<ItemCategory, string>> = {
  훈장:    '/equip-defaults/훈장.png',
  모자:    '/equip-defaults/모자.png',
  귀고리:  '/equip-defaults/귀고리.png',
  펜던트:  '/equip-defaults/펜던트.png',
  반지:    '/equip-defaults/반지.png',
  망토:    '/equip-defaults/망토.png',
  전신:    '/equip-defaults/전신.png',
  상의:    '/equip-defaults/상의.png',
  하의:    '/equip-defaults/하의.png',
  장갑:    '/equip-defaults/장갑.png',
  신발:    '/equip-defaults/신발.png',
  무기:    '/equip-defaults/무기.png',
  방패:    '/equip-defaults/방패.png',
  어깨장식:'/equip-defaults/어깨장식.png',
};

// ── Grid definition ────────────────────────────────────────────────────────────

type ItemSlotDef = { kind: 'item'; category: ItemCategory; slotIndex: number; disabled?: boolean };
type InactiveSlotDef = { kind: 'inactive'; label: string };
type EmptySlotDef = { kind: 'empty' };
type SlotDef = ItemSlotDef | InactiveSlotDef | EmptySlotDef;

const E: EmptySlotDef = { kind: 'empty' };
const I = (label: string): InactiveSlotDef => ({ kind: 'inactive', label });
const S = (category: ItemCategory, slotIndex = 0): ItemSlotDef => ({ kind: 'item', category, slotIndex });
const D = (category: ItemCategory, slotIndex = 0): ItemSlotDef => ({ kind: 'item', category, slotIndex, disabled: true });

// 5 columns × 8 rows
const GRID: SlotDef[][] = [
  //  C1           C2             C3              C4              C5
  [E,             S('모자'),      E,              I('TICKET'),    I('TICKET')],
  [S('훈장'),     D('얼굴장식'),  E,              S('반지', 0),   S('반지', 1)],
  [E,             D('눈장식'),    E,              S('귀고리'),    S('어깨장식')],
  [S('망토'),     S('상의'),      S('펜던트'),    S('무기'),      S('방패')],
  [S('장갑'),     S('하의'),      D('벨트'),      S('반지', 2),   S('반지', 3)],
  [E,             S('신발'),      E,              E,              E],
  [I('TAMING'),   E,              I('MOB EQ'),    E,              E],
  [E,             I('SADDLE'),    E,              I('PET'),       E],
];

const LABEL: Partial<Record<ItemCategory, string>> = {
  훈장: '훈장', 모자: '모자', 귀고리: '귀고리', 얼굴장식: '얼굴', 눈장식: '눈',
  펜던트: '펜던트', 반지: '반지', 벨트: '벨트', 망토: '망토', 전신: '전신',
  상의: '상의', 하의: '하의', 장갑: '장갑', 신발: '신발', 무기: '무기',
  방패: '방패', 어깨장식: '어깨',
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function getItemForSlot(items: ItemData[], def: ItemSlotDef): ItemData | undefined {
  if (def.category === '상의') {
    const tops = items.filter((i) => i.category === '상의');
    if (tops[def.slotIndex]) return tops[def.slotIndex];
    return items.filter((i) => i.category === '전신')[0];
  }
  return items.filter((i) => i.category === def.category)[def.slotIndex];
}

// ── Item tooltip content ───────────────────────────────────────────────────────

const FORMULA_BASIC_KEYS = new Set(['incINT', 'incLUK', 'incMAD']);

function ItemTooltip({
  item,
  canEquip,
  isConflict,
  effectiveLukAtCheck,
}: {
  item: ItemData;
  canEquip?: boolean;
  isConflict?: boolean;
  effectiveLukAtCheck?: number;
}) {
  const displayName = item.alias || item.name;
  const hasAlias = item.alias && item.alias !== item.name;
  const visibleStats = item.basicStats.filter((s) => s.value !== 0);
  const hasPotentials = item.potentials.length > 0;

  return (
    <div className="space-y-1.5 text-left min-w-[160px]">
      {/* Header */}
      <div>
        <div className="font-semibold text-sm leading-tight">{displayName}</div>
        {hasAlias && <div className="text-xs opacity-60">{item.name}</div>}
        <div className="text-xs opacity-60">{item.category}</div>
      </div>

      {/* Equip status */}
      <div className={cn(
        'text-xs font-medium',
        isConflict ? 'text-yellow-300' : canEquip ? 'text-green-300' : 'text-red-300',
      )}>
        {isConflict ? '⚠ 충돌' : canEquip ? '✓ 착용 가능' : '✗ 착용 불가'}
      </div>

      {/* Requirements */}
      {(item.requiredLuk > 0 || item.reqLevelEquip != null) && (
        <div className="border-t border-white/20 pt-1.5 space-y-0.5">
          {item.reqLevelEquip != null && (
            <div className="text-xs opacity-80">필요 레벨: {item.reqLevelEquip}</div>
          )}
          {item.requiredLuk > 0 && (
            <div className="text-xs opacity-80">
              필요 LUK: {item.requiredLuk}
              {effectiveLukAtCheck != null && (
                <span className={cn('ml-1', Math.floor(effectiveLukAtCheck) >= item.requiredLuk ? 'text-green-300' : 'text-red-300')}>
                  (현재 {Math.floor(effectiveLukAtCheck)})
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* 기본 옵션 */}
      {visibleStats.length > 0 && (
        <div className="border-t border-white/20 pt-1.5">
          <div className="text-xs text-white/40 mb-0.5">기본 옵션</div>
          <div className="space-y-0.5">
            {visibleStats.map((s) => (
              <div key={s.key} className={cn('text-xs', FORMULA_BASIC_KEYS.has(s.key) ? 'text-yellow-200' : 'opacity-70')}>
                {s.label} +{s.value}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 잠재 옵션 */}
      {hasPotentials && (
        <div className="border-t border-white/20 pt-1.5">
          <div className="text-xs text-white/40 mb-0.5">잠재 옵션</div>
          <div className="space-y-0.5">
            {item.potentials.map((p, i) => {
              const def = POTENTIAL_DEFS.find((d) => d.key === p.key);
              return (
                <div key={i} className={cn('text-xs', def?.affectsFormula ? 'text-yellow-200' : 'opacity-70')}>
                  {p.label} +{p.value}{def?.pct ? '%' : ''}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Single slot ────────────────────────────────────────────────────────────────

interface SlotProps {
  def: SlotDef;
  item?: ItemData;
  canEquip?: boolean;
  isConflict?: boolean;
  isSaved?: boolean;
  isBlocked?: boolean;
  effectiveLukAtCheck?: number;
  onClick?: () => void;
  onRemove?: () => void;
  onToggleSave?: () => void;
}

function Slot({ def, item, canEquip, isConflict, isSaved, isBlocked, effectiveLukAtCheck, onClick, onRemove, onToggleSave }: SlotProps) {
  if (def.kind === 'empty') {
    return <div className="w-[76px] h-[76px]" />;
  }

  if (def.kind === 'inactive') {
    return (
      <div className="w-[76px] h-[76px] rounded border border-border/30 bg-muted/20 flex items-end justify-start p-0.5">
        <span className="text-xs text-muted-foreground/40 leading-tight">{def.label}</span>
      </div>
    );
  }

  // item slot
  const defaultImg = DEFAULT_IMAGE[def.category];
  const displayImg = item?.imageUrl || null;
  const showRed = item != null && (isConflict || canEquip === false);

  // Disabled slot (미구현 부위)
  if (def.disabled) {
    return (
      <div className="w-[76px] h-[76px] rounded border border-border/30 bg-muted/20 relative overflow-hidden flex items-center justify-center cursor-not-allowed">
        {defaultImg && (
          <Image src={defaultImg} alt={def.category} width={58} height={58} className="object-contain opacity-25" unoptimized />
        )}
        {!defaultImg && (
          <span className="text-xs text-muted-foreground/30 select-none">{LABEL[def.category]}</span>
        )}
      </div>
    );
  }

  // Contextually blocked empty slot (e.g. 하의 when 전신 is equipped)
  if (!item && isBlocked) {
    return (
      <div className="w-[76px] h-[76px] rounded border border-dashed border-orange-500/25 bg-orange-500/5 flex items-center justify-center cursor-not-allowed">
        <span className="text-xs text-muted-foreground/30 text-center leading-tight px-1 select-none">
          {LABEL[def.category] ?? def.category}
        </span>
      </div>
    );
  }

  const slotContent = (
    <div className="relative group w-[76px] h-[76px]">
      <button
        onClick={onClick}
        className={cn(
          'w-full h-full rounded border transition-all relative overflow-hidden flex items-center justify-center',
          item
            ? 'border-border/60 bg-muted/40 hover:border-[var(--gold)]/60'
            : 'border-dashed border-border/50 bg-muted/10 hover:border-[var(--gold)]/40 hover:bg-muted/20',
        )}
      >
        {displayImg ? (
          <Image src={displayImg} alt={item!.alias || item!.name} width={58} height={58} className="object-contain" unoptimized />
        ) : item && defaultImg ? (
          // item equipped but no imageUrl (not in DB) → show default at normal opacity
          <Image src={defaultImg} alt={def.category} width={58} height={58} className="object-contain opacity-80" unoptimized />
        ) : (
          <span className="text-xs text-muted-foreground/50 text-center leading-tight px-1 select-none">
            {LABEL[def.category] ?? def.category}
          </span>
        )}

        {showRed && <div className="absolute inset-0 bg-red-500/40 rounded" />}
      </button>

      {/* Star button — top-left */}
      {item && onToggleSave && (
        <button
          onClick={(e) => { e.stopPropagation(); onToggleSave(); }}
          className={cn(
            'absolute top-1 left-1 w-5 h-5 rounded-full bg-background/80 border transition-colors z-10 flex items-center justify-center',
            isSaved
              ? 'border-[var(--gold)]/60 text-[var(--gold)]'
              : 'border-border/60 text-muted-foreground/50 hidden group-hover:flex hover:text-[var(--gold)] hover:border-[var(--gold)]/40',
          )}
          style={{ fontSize: '9px', lineHeight: 1 }}
        >
          {isSaved ? '★' : '☆'}
        </button>
      )}

      {/* Remove button — top-right */}
      {item && onRemove && (
        <button
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-background/80 border border-border/60 text-muted-foreground hover:text-[var(--unequipped)] hover:border-[var(--unequipped)]/60 hidden group-hover:flex items-center justify-center transition-colors z-10"
          style={{ fontSize: '9px', lineHeight: 1 }}
        >
          ✕
        </button>
      )}
    </div>
  );

  if (!item) return slotContent;

  return (
    <Tooltip>
      <TooltipTrigger render={<div className="w-[76px] h-[76px]" />}>
        {slotContent}
      </TooltipTrigger>
      <TooltipContent
        side="right"
        sideOffset={6}
        className="bg-[oklch(0.12_0.02_255/0.97)] border border-white/10 text-white rounded-lg px-3 py-2.5 shadow-xl max-w-[220px]"
      >
        <ItemTooltip
          item={item}
          canEquip={canEquip}
          isConflict={isConflict}
          effectiveLukAtCheck={effectiveLukAtCheck}
        />
      </TooltipContent>
    </Tooltip>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

interface AvatarEquipWindowProps {
  items: ItemData[];
  result: CalculationResult;
  savedIds: Set<string>;
  blockedCategories: ItemCategory[];
  onSlotClick: (category: ItemCategory, slotIndex: number) => void;
  onItemClick: (item: ItemData) => void;
  onItemRemove: (id: string) => void;
  onItemToggleSave: (item: ItemData) => void;
  onSaveAll: () => void;
}

export function AvatarEquipWindow({ items, result, savedIds, blockedCategories, onSlotClick, onItemClick, onItemRemove, onItemToggleSave, onSaveAll }: AvatarEquipWindowProps) {
  const equipResultById = new Map(result.equipResults.map((r) => [r.item.id, r]));
  const unsavedCount = items.filter((i) => !savedIds.has(i.id)).length;
  const blockedSet = new Set(blockedCategories);

  return (
    <TooltipProvider delay={300}>
      <div className="inline-flex flex-col gap-0.5">
        <div className="p-2 rounded-lg border border-border bg-card/60">
          {GRID.map((row, ri) => (
            <div key={ri} className={cn('flex gap-1', ri > 0 && 'mt-1')}>
              {row.map((def, ci) => {
                if (def.kind !== 'item') {
                  return <Slot key={ci} def={def} />;
                }

                const item = getItemForSlot(items, def);
                const equipResult = item ? equipResultById.get(item.id) : undefined;
                const slotBlocked = !def.disabled && !item && blockedSet.has(def.category);

                return (
                  <Slot
                    key={ci}
                    def={def}
                    item={item}
                    canEquip={equipResult?.canEquip}
                    isConflict={item ? result.conflictIds.has(item.id) : false}
                    isSaved={item ? savedIds.has(item.id) : false}
                    isBlocked={slotBlocked}
                    effectiveLukAtCheck={equipResult?.effectiveLukAtCheck}
                    onClick={() => {
                      if (def.disabled || slotBlocked) return;
                      if (item) onItemClick(item);
                      else onSlotClick(def.category, def.slotIndex);
                    }}
                    onRemove={item && !def.disabled ? () => onItemRemove(item.id) : undefined}
                    onToggleSave={item && !def.disabled ? () => onItemToggleSave(item) : undefined}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {items.length > 0 && (
          <button
            onClick={onSaveAll}
            disabled={unsavedCount === 0}
            className={cn(
              'text-xs px-3 py-1.5 rounded border transition-colors w-full',
              unsavedCount > 0
                ? 'border-[var(--gold)]/40 text-[var(--gold)] hover:bg-[var(--gold)]/10'
                : 'border-border/30 text-muted-foreground/40 cursor-default',
            )}
          >
            {unsavedCount > 0 ? `★ 일괄저장 (미저장 ${unsavedCount}개)` : '★ 모두 저장됨'}
          </button>
        )}
      </div>
    </TooltipProvider>
  );
}
