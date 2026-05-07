'use client';

import { cn } from '@/lib/utils';

interface SkillRowProps {
  label: string;
  level: number;
  max: number;
  presets?: number[];
  onChange: (v: number) => void;
}

function SkillRow({ label, level, max, presets, onChange }: SkillRowProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground w-20 shrink-0">{label}</span>
      <button
        onClick={() => onChange(Math.max(0, level - 1))}
        className="w-6 h-6 rounded border border-border text-xs hover:border-[var(--gold)]/50 hover:text-[var(--gold)] transition-colors flex items-center justify-center"
      >
        −
      </button>
      <span className="text-xs font-mono tabular-nums w-10 text-center">
        Lv.{level}
      </span>
      <button
        onClick={() => onChange(Math.min(max, level + 1))}
        className="w-6 h-6 rounded border border-border text-xs hover:border-[var(--gold)]/50 hover:text-[var(--gold)] transition-colors flex items-center justify-center"
      >
        +
      </button>
      {presets ? (
        <div className="flex gap-1">
          {presets.map((p) => (
            <button
              key={p}
              onClick={() => onChange(p)}
              className={cn(
                'text-xs px-1.5 py-0.5 rounded border transition-colors',
                level === p
                  ? 'border-[var(--gold)]/60 text-[var(--gold)] bg-[var(--gold)]/10'
                  : 'border-border text-muted-foreground hover:border-[var(--gold)]/40 hover:text-[var(--gold)]',
              )}
            >
              {p}
            </button>
          ))}
        </div>
      ) : (
        <button
          onClick={() => onChange(level === max ? 0 : max)}
          className={cn(
            'text-xs px-2 py-0.5 rounded border transition-colors',
            level === max
              ? 'border-[var(--gold)]/60 text-[var(--gold)] bg-[var(--gold)]/10'
              : 'border-border text-muted-foreground hover:border-[var(--gold)]/40 hover:text-[var(--gold)]',
          )}
        >
          M
        </button>
      )}
    </div>
  );
}

interface SkillBuffPanelProps {
  meditationLevel: number;
  mapleHeroLevel: number;
  onMeditationChange: (v: number) => void;
  onMapleHeroChange: (v: number) => void;
}

export function SkillBuffPanel({
  meditationLevel,
  mapleHeroLevel,
  onMeditationChange,
  onMapleHeroChange,
}: SkillBuffPanelProps) {
  return (
    <div className="space-y-2">
      <SkillRow label="메디테이션" level={meditationLevel} max={20} onChange={onMeditationChange} />
      <SkillRow label="메이플 용사" level={mapleHeroLevel} max={30} presets={[0, 10, 20, 30]} onChange={onMapleHeroChange} />
    </div>
  );
}
