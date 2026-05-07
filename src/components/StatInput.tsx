'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface StatInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  className?: string;
  placeholder?: string;
  min?: number;
  step?: number;
}

export function StatInput({ label, value, onChange, suffix, className, placeholder, min = 0, step = 1 }: StatInputProps) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label className="text-xs text-muted-foreground whitespace-nowrap">{label}</Label>
      <div className="relative">
        <Input
          type="number"
          min={min}
          value={value === 0 ? '' : value}
          placeholder={placeholder ?? '0'}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          className="h-8 text-sm pr-5 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        {suffix && (
          <span className="absolute right-6 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">
            {suffix}
          </span>
        )}
        <div className="absolute right-0 top-0 bottom-0 flex flex-col border-l border-border/40">
          <button
            type="button"
            onClick={() => onChange(value + step)}
            className="flex-1 w-5 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors border-b border-border/40 rounded-tr select-none"
            style={{ fontSize: '8px', lineHeight: 1 }}
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => onChange(Math.max(min, value - step))}
            className="flex-1 w-5 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors rounded-br select-none"
            style={{ fontSize: '8px', lineHeight: 1 }}
          >
            ▼
          </button>
        </div>
      </div>
    </div>
  );
}
