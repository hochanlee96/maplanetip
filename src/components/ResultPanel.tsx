'use client';

import { CalculationResult, OverLukInfo, MarginalInfo } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface ResultPanelProps {
  result: CalculationResult;
  overLukInfo?: OverLukInfo | null;
  marginalInfo?: MarginalInfo;
}

function Row({ label, value, highlight, sub }: { label: string; value: string; highlight?: boolean; sub?: boolean }) {
  return (
    <div className={cn('flex items-center justify-between py-0.5', sub && 'pl-3')}>
      <span className={cn('text-sm', sub ? 'text-muted-foreground text-xs' : 'text-foreground')}>
        {label}
      </span>
      <span className={cn(
        'font-mono font-semibold tabular-nums',
        highlight ? 'text-[var(--gold)] text-lg' : sub ? 'text-xs text-muted-foreground' : 'text-sm',
      )}>
        {value}
      </span>
    </div>
  );
}

export function ResultPanel({ result, overLukInfo, marginalInfo }: ResultPanelProps) {
  const { equipResults, hapmaBreakdown: b, equippedIds, conflictIds } = result;

  const fmt = (n: number, d = 2) => (Number.isInteger(n) ? n.toLocaleString() : n.toFixed(d));

  // Sort by착용 순서 (필요LUK ascending, unequipped at end)
  const sortedByOrder = [...equipResults].sort((a, b) => {
    if (conflictIds.has(a.item.id)) return 1;
    if (conflictIds.has(b.item.id)) return -1;
    return a.order - b.order;
  });

  const equippedCount = equippedIds.size;
  const totalValid = equipResults.filter((r) => !conflictIds.has(r.item.id)).length;

  return (
    <div className="space-y-4">
      {/* Final 합마 */}
      <Card className="border-[var(--gold)]/40">
        <CardHeader className="pb-1 pt-3 px-4">
          <CardTitle className="text-sm text-[var(--gold)]">최종 합마 (INT + 마력)</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="text-4xl font-bold text-[var(--gold)] tabular-nums text-center py-2">
            {fmt(b.finalHapma)}
          </div>
          <Separator className="my-2" />
          <div>
            <Row label={`기본합 (순인트 + 아이템)`} value={String(b.baseInt)} sub />
            <Row label={`INT % 합산 (+${fmt(b.totalPctInt, 1)}%)`} value={fmt(b.intAfterPct)} sub />
            {b.mapleHeroLevel > 0 && (
              <Row label={`메이플 용사 Lv.${b.mapleHeroLevel} (+${b.mapleHeroPct}%)`} value={`+${fmt(b.mapleHeroBonusInt)}`} sub />
            )}
            <Row label={`마력 +${b.totalMagicAtkFlat}`} value={fmt(b.hapmaBeforeMagicPct)} sub />
            {b.totalMagicAtkPct > 0 && (
              <Row label={`마력 % (+${fmt(b.totalMagicAtkPct, 1)}%)`} value={`× ${(1 + b.totalMagicAtkPct / 100).toFixed(2)}`} sub />
            )}
            {b.meditationLevel > 0 && (
              <Row label={`메디테이션 Lv.${b.meditationLevel}`} value={`+${b.meditationLevel}`} sub />
            )}
          </div>
        </CardContent>
      </Card>

      {/* INT 상세 */}
      <Card>
        <CardHeader className="pb-1 pt-3 px-4">
          <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">INT 계산</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-3">
          <Row label="순인트" value={String(b.pureInt)} sub />
          <Row label="아이템 기본 INT" value={`+${b.basicIntFromItems}`} sub />
          <Row label="잠재기본 INT" value={`+${b.potentialFlatIntFromItems}`} sub />
          <Separator className="my-1.5" />
          <Row label="기본 합산" value={String(b.baseInt)} />
          <Row label={`적용 후 (${fmt(b.totalPctInt, 1)}%)`} value={fmt(b.intAfterPct)} />
          {b.mapleHeroLevel > 0 && (
            <Row label={`메이플 용사 (+${b.mapleHeroPct}%)`} value={`+${fmt(b.mapleHeroBonusInt)}`} sub />
          )}
        </CardContent>
      </Card>

      {/* 스펙업 효율 */}
      {marginalInfo && (
        <Card>
          <CardHeader className="pb-1 pt-3 px-4">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              스펙업 1단위당 합마 증가
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
              {[
                { label: '레벨업 (INT +5)', value: marginalInfo.gainLevelUp },
                { label: 'INT +1%',         value: marginalInfo.gainIntPct  },
                { label: '마력 +1',          value: marginalInfo.gainMadFlat },
                { label: '마력 +1%',         value: marginalInfo.gainMadPct  },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between py-0.5 col-span-2 sm:col-span-1">
                  <span className="text-xs text-muted-foreground">{label}</span>
                  <span className="text-xs font-mono font-semibold text-[var(--gold)] tabular-nums">
                    +{fmt(value)}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground/50 mt-2">각 수치는 선형 — N배 추론 가능</p>
          </CardContent>
        </Card>
      )}

      {/* LUK 부족 / 오버럭 분석 */}
      {overLukInfo && (
        overLukInfo.hasLukShortage ? (
          <Card className="border-orange-500/30">
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center justify-between">
                <span>LUK 부족</span>
                <span className="text-orange-400 font-normal normal-case">
                  +{overLukInfo.additionalLukNeeded} 더 필요
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3 space-y-2">
              <div className="space-y-1">
                {overLukInfo.underItems.map((item) => {
                  const deficit = item.requiredLuk - Math.floor(item.effectiveLukAtCheck);
                  return (
                    <div key={item.name + item.requiredLuk} className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground truncate max-w-[120px]">{item.name}</span>
                      <span className="font-mono text-orange-400 shrink-0">
                        LUK {item.requiredLuk} <span className="text-muted-foreground">(부족 {deficit})</span>
                      </span>
                    </div>
                  );
                })}
              </div>
              <Separator />
              <Row label="전체 착용 가능 순럭" value={String(overLukInfo.minLukToEquipAll)} />
            </CardContent>
          </Card>
        ) : (
          <Card className={cn(overLukInfo.overLuk > 0 && 'border-sky-500/30')}>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center justify-between">
                <span>오버럭 분석</span>
                {overLukInfo.overLuk > 0 && (
                  <span className="text-sky-400 font-normal normal-case">오버럭 {overLukInfo.overLuk}</span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3 space-y-2">
              {overLukInfo.overLuk === 0 ? (
                <p className="text-xs text-muted-foreground">오버럭 없음 — 순럭이 최적화되어 있습니다</p>
              ) : (
                <>
                  <div className="space-y-0.5">
                    <Row label="현재 순럭" value={String(overLukInfo.optPureLuk + overLukInfo.overLuk)} sub />
                    <Row label="최소 필요 순럭" value={String(overLukInfo.optPureLuk)} sub />
                    <Row label="오버럭" value={String(overLukInfo.overLuk)} sub />
                  </div>
                  <Separator />
                  <div className="space-y-0.5">
                    <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wide">스탯 초기화 후 재분배 시</p>
                    <Row label="순럭" value={String(overLukInfo.optPureLuk)} sub />
                    <Row label="순인트" value={`${overLukInfo.optPureInt} (+${overLukInfo.overLuk})`} sub />
                  </div>
                  <Separator />
                  <Row label="최적 합마" value={fmt(overLukInfo.optHapma)} />
                  <Row label="합마 증가" value={`+${fmt(overLukInfo.hapmaGain)}`} highlight />
                </>
              )}
            </CardContent>
          </Card>
        )
      )}

      {/* 착용 순서 */}
      <Card>
        <CardHeader className="pb-1 pt-3 px-4">
          <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center justify-between">
            <span>착용 순서 (LUK 낮은 순)</span>
            <span className="font-normal normal-case">{equippedCount}/{totalValid}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-3">
          {sortedByOrder.length === 0 ? (
            <p className="text-xs text-muted-foreground">아이템을 추가하세요</p>
          ) : (
            <div className="space-y-1">
              {sortedByOrder.map((r) => {
                const conflict = conflictIds.has(r.item.id);
                return (
                  <div key={r.item.id} className="flex items-center gap-2 text-sm">
                    <span className={cn(
                      'text-xs w-5 text-center font-mono shrink-0',
                      conflict ? 'text-yellow-500' : r.canEquip ? 'text-[var(--equipped)]' : 'text-[var(--unequipped)]',
                    )}>
                      {conflict ? '!' : r.canEquip ? r.order : '✗'}
                    </span>
                    <span className={cn('flex-1 truncate', !r.canEquip && 'text-muted-foreground', conflict && 'text-yellow-500')}>
                      {r.item.name || r.item.category}
                    </span>
                    {!conflict && r.requiredLuk > 0 && (
                      <span className="text-xs text-muted-foreground shrink-0">
                        LUK {r.requiredLuk} / {Math.floor(r.effectiveLukAtCheck)}
                      </span>
                    )}
                    {conflict && (
                      <span className="text-xs text-yellow-500 shrink-0">충돌</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
