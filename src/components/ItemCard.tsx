'use client';

import { useState } from 'react';
import { ItemData, CATEGORY_CONFIG, POTENTIAL_DEFS } from '@/types';
import { cn } from '@/lib/utils';
import Image from 'next/image';

interface ItemCardProps {
  item: ItemData;
  equipped: boolean | null;
  isConflict: boolean;
  equipOrder?: number;
  effectiveLuk?: number;
  onEdit: () => void;
  onRemove: () => void;
  onSave: () => void;
}

export function ItemCard({
  item, equipped, isConflict, equipOrder, effectiveLuk, onEdit, onRemove, onSave,
}: ItemCardProps) {
  const [expanded, setExpanded] = useState(false);
  const cfg = CATEGORY_CONFIG[item.category];

  const statusColor = isConflict
    ? 'text-yellow-500 bg-yellow-500/10'
    : equipped === true
    ? 'text-[var(--equipped)] bg-[var(--equipped)]/10'
    : equipped === false
    ? 'text-[var(--unequipped)] bg-[var(--unequipped)]/10'
    : 'text-muted-foreground bg-muted';

  const statusLabel = isConflict
    ? '충돌'
    : equipped === true
    ? `${equipOrder}번째`
    : equipped === false
    ? '미착용'
    : '—';

  // Collapsed summary from basicStats
  const intStat = item.basicStats.find((s) => s.key === 'incINT');
  const madStat = item.basicStats.find((s) => s.key === 'incMAD');
  const pctInt = item.potentials.filter((p) => p.key === 'pct_int').reduce((s, p) => s + p.value, 0);

  const summaryParts: string[] = [];
  if (intStat?.value) summaryParts.push(`INT +${intStat.value}`);
  if (madStat?.value) summaryParts.push(`마력 +${madStat.value}`);
  if (pctInt > 0) summaryParts.push(`INT ${pctInt}%`);

  return (
    <div
      className={cn(
        'border rounded-lg transition-all duration-200',
        isConflict && 'border-yellow-500/40 opacity-60',
        !isConflict && equipped === true && 'border-[var(--equipped)]/30',
        !isConflict && equipped === false && 'border-[var(--unequipped)]/30 opacity-70',
        !isConflict && equipped === null && 'border-border',
      )}
    >
      {/* Collapsed header */}
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer select-none"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="w-7 h-7 flex items-center justify-center shrink-0">
          {item.imageUrl ? (
            <Image src={item.imageUrl} alt={item.alias || item.name} width={28} height={28} className="object-contain" unoptimized />
          ) : (
            <span className="text-lg">{cfg.icon}</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">
            {item.alias || item.name || <span className="text-muted-foreground italic">이름 없음</span>}
          </div>
          <div className="text-xs text-muted-foreground truncate">
            {item.category}{summaryParts.length > 0 && ` · ${summaryParts.join(' · ')}`}
          </div>
        </div>

        <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full shrink-0', statusColor)}>
          {statusLabel}
        </span>

        {!isConflict && item.requiredLuk > 0 && effectiveLuk !== undefined && (
          <span className="text-xs shrink-0 text-right leading-tight hidden sm:block">
            <span className="text-muted-foreground">필요 {item.requiredLuk}</span>
            <span className="mx-1 text-muted-foreground/40">/</span>
            <span className={equipped === true ? 'text-[var(--equipped)]' : 'text-[var(--unequipped)]'}>
              확보 {Math.floor(effectiveLuk)}
            </span>
          </span>
        )}

        <span className={cn('text-muted-foreground text-xs transition-transform shrink-0', expanded && 'rotate-180')}>▼</span>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="px-3 pb-3 border-t border-border pt-2 space-y-2.5">

          {/* Requirements */}
          {(item.reqLevelEquip != null || item.requiredLuk > 0) && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wide mb-1">요구 조건</p>
              <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                {item.reqLevelEquip != null && <span>레벨 {item.reqLevelEquip}</span>}
                {item.requiredLuk > 0 && <span>LUK {item.requiredLuk}</span>}
              </div>
            </div>
          )}

          {/* Basic stats */}
          {item.basicStats.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wide mb-1">기본 옵션</p>
              <div className="space-y-0.5">
                {item.basicStats.map((s) => (
                  <div key={s.key} className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{s.label}</span>
                    <span className={cn(
                      s.key === 'incINT' || s.key === 'incMAD' ? 'text-[var(--gold)]' : '',
                    )}>
                      {s.key === 'tuc' ? s.value : `+${s.value}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Potentials */}
          {item.potentials.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wide mb-1">잠재 옵션</p>
              <div className="space-y-0.5">
                {item.potentials.map((p, i) => {
                  const isPct = POTENTIAL_DEFS.find((d) => d.key === p.key)?.pct ?? p.label.endsWith('%');
                  const affects = POTENTIAL_DEFS.find((d) => d.key === p.key)?.affectsFormula ?? false;
                  return (
                    <div key={i} className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{p.label}</span>
                      <span className={cn(affects ? 'text-[var(--gold)]' : '')}>
                        +{p.value}{isPct ? '%' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={onSave}
              className="text-xs px-2 py-1 rounded border border-border hover:border-[var(--gold)]/60 hover:text-[var(--gold)] transition-colors"
            >
              ☆ 저장
            </button>
            <button
              onClick={onEdit}
              className="text-xs px-2 py-1 rounded border border-border hover:border-[var(--gold)]/50 hover:text-[var(--gold)] transition-colors"
            >
              편집
            </button>
            <button
              onClick={onRemove}
              className="text-xs px-2 py-1 rounded border border-border hover:border-[var(--unequipped)]/60 hover:text-[var(--unequipped)] transition-colors ml-auto"
            >
              삭제
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
