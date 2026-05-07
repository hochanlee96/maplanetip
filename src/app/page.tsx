'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import { ItemData, ItemCategory, CATEGORY_CONFIG, Build, LibraryItem, OverLukInfo, MarginalInfo } from '@/types';
import { calculate } from '@/lib/calculator';
import { currentState, builds as buildsStore, library as libraryStore } from '@/lib/storage';
import { ItemCard } from '@/components/ItemCard';
import { ResultPanel } from '@/components/ResultPanel';
import { StatInput } from '@/components/StatInput';
import { AddItemDialog } from '@/components/AddItemDialog';
import { AvatarEquipWindow } from '@/components/AvatarEquipWindow';
import { SkillBuffPanel } from '@/components/SkillBuffPanel';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// ── Helpers ──────────────────────────────────────────────────────────────────

function calcTotalAP(level: number): number | null {
  if (level <= 0) return null;
  return (level - 1) * 5 + (level >= 70 ? 5 : 0) + (level >= 120 ? 5 : 0);
}

function getBlockedCategories(items: ItemData[]): ItemCategory[] {
  const presentCategories = new Set(items.map((i) => i.category));
  const categoryCounts = new Map<ItemCategory, number>();
  items.forEach((i) => categoryCounts.set(i.category, (categoryCounts.get(i.category) ?? 0) + 1));

  const blocked: ItemCategory[] = [];
  for (const cat of Object.keys(CATEGORY_CONFIG) as ItemCategory[]) {
    const cfg = CATEGORY_CONFIG[cat];
    const conflicted = cfg.conflicts.some((c) => presentCategories.has(c));
    const full = (categoryCounts.get(cat) ?? 0) >= cfg.maxCount;
    if (conflicted || full) blocked.push(cat);
  }
  return blocked;
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function Home() {
  const [characterLevel, setCharacterLevel] = useState(0);
  const [pureInt, setPureInt] = useState(0);
  const [pureLuk, setPureLuk] = useState(0);
  const [items, setItems] = useState<ItemData[]>([]);
  const [mapleHeroLevel, setMapleHeroLevel] = useState(0);
  const [meditationLevel, setMeditationLevel] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemData | null>(null);
  const [dialogCategory, setDialogCategory] = useState<ItemCategory | undefined>(undefined);
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);
  const [savedBuilds, setSavedBuilds] = useState<Build[]>([]);
  const [buildMenuOpen, setBuildMenuOpen] = useState(false);
  const [buildNameInput, setBuildNameInput] = useState('');
  const [savingBuild, setSavingBuild] = useState(false);

  useEffect(() => {
    const state = currentState.load();
    setCharacterLevel(state.characterLevel ?? 0);
    setPureInt(state.pureInt);
    setPureLuk(state.pureLuk);
    setItems(state.items);
    setMapleHeroLevel(state.mapleHeroLevel ?? 0);
    setMeditationLevel(state.meditationLevel ?? 0);
    setLibraryItems(libraryStore.load());
    setSavedBuilds(buildsStore.load());
  }, []);

  useEffect(() => {
    currentState.save({ characterLevel, pureInt, pureLuk, items, mapleHeroLevel, meditationLevel });
  }, [pureInt, pureLuk, items, mapleHeroLevel, meditationLevel]);

  const result = useMemo(
    () => calculate({ pureInt, pureLuk, characterLevel }, items, { mapleHeroLevel, meditationLevel }),
    [characterLevel, pureInt, pureLuk, items, mapleHeroLevel, meditationLevel],
  );
  const savedIds = useMemo(() => new Set(libraryItems.map((i) => i.id)), [libraryItems]);

  const marginalInfo = useMemo<MarginalInfo>(() => {
    const b = result.hapmaBreakdown;
    const madMult = 1 + b.totalMagicAtkPct / 100;
    return {
      gainLevelUp: (5 * (1 + b.totalPctInt / 100) + 5 * (b.mapleHeroPct / 100)) * madMult,
      gainIntPct:  b.baseInt * 0.01 * madMult,
      gainMadFlat: madMult,
      gainMadPct:  b.hapmaBeforeMagicPct * 0.01,
    };
  }, [result]);

  const overLukInfo = useMemo<OverLukInfo | null>(() => {
    if (items.length === 0) return null;

    const levelOk = (item: ItemData) =>
      characterLevel === 0 || item.reqLevelEquip == null || characterLevel >= item.reqLevelEquip;

    // Items that fail solely due to LUK (not conflict, not level)
    const lukShortageResults = result.equipResults.filter(
      (r) =>
        !result.conflictIds.has(r.item.id) &&
        !r.canEquip &&
        levelOk(r.item) &&
        Math.floor(r.effectiveLukAtCheck) < r.requiredLuk,
    );

    if (lukShortageResults.length > 0) {
      // Binary search: minimum pureLUK to equip ALL shortage items
      const maxReq = Math.max(...lukShortageResults.map((r) => r.requiredLuk));
      const shortageIds = new Set(lukShortageResults.map((r) => r.item.id));
      const allEquipped = (testLuk: number) => {
        const t = calculate({ pureInt, pureLuk: testLuk, characterLevel }, items, { mapleHeroLevel, meditationLevel });
        for (const id of shortageIds) if (!t.equippedIds.has(id)) return false;
        return true;
      };
      let lo = pureLuk + 1, hi = maxReq;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (allEquipped(mid)) hi = mid; else lo = mid + 1;
      }
      return {
        hasLukShortage: true,
        underItems: lukShortageResults.map((r) => ({
          name: r.item.alias || r.item.name,
          category: r.item.category,
          requiredLuk: r.requiredLuk,
          effectiveLukAtCheck: r.effectiveLukAtCheck,
        })),
        minLukToEquipAll: lo,
        additionalLukNeeded: lo - pureLuk,
      };
    }

    // All valid items equipped — over-LUK mode
    if (result.equippedIds.size === 0) return null;

    const currentIds = result.equippedIds;
    const sameSet = (ids: Set<string>) => {
      if (ids.size !== currentIds.size) return false;
      for (const id of currentIds) if (!ids.has(id)) return false;
      return true;
    };

    let lo = 4, hi = pureLuk;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      const t = calculate({ pureInt, pureLuk: mid, characterLevel }, items, { mapleHeroLevel, meditationLevel });
      if (sameSet(t.equippedIds)) hi = mid; else lo = mid + 1;
    }
    const minLuk = lo;
    const overLuk = pureLuk - minLuk;
    const optResult = calculate(
      { pureInt: pureInt + overLuk, pureLuk: minLuk, characterLevel },
      items,
      { mapleHeroLevel, meditationLevel },
    );
    return {
      hasLukShortage: false,
      minLuk,
      overLuk,
      optPureInt: pureInt + overLuk,
      optPureLuk: minLuk,
      optHapma: optResult.hapmaBreakdown.finalHapma,
      hapmaGain: optResult.hapmaBreakdown.finalHapma - result.hapmaBreakdown.finalHapma,
    };
  }, [result, pureInt, pureLuk, characterLevel, items, mapleHeroLevel, meditationLevel]);
  const blockedCategories = useMemo(() => getBlockedCategories(items), [items]);
  const equipResultById = useMemo(
    () => new Map(result.equipResults.map((r) => [r.item.id, r])),
    [result],
  );

  const handleLevelChange = useCallback((newLevel: number) => {
    setCharacterLevel(newLevel);
    const newAP = calcTotalAP(newLevel);
    if (newAP === null) return;
    setPureLuk((prevLuk) => {
      const lukSpend = Math.max(0, prevLuk - 4);
      const capped = Math.min(lukSpend, newAP);
      const adjustedLuk = 4 + capped;
      setPureInt(13 + Math.max(0, newAP - capped));
      return adjustedLuk;
    });
  }, []);

  const handlePureIntChange = useCallback((newInt: number) => {
    setPureInt(newInt);
    const totalAP = calcTotalAP(characterLevel);
    if (totalAP === null) return;
    const intSpend = Math.max(0, newInt - 13);
    setPureLuk(4 + Math.max(0, totalAP - intSpend));
  }, [characterLevel]);

  const handleOptimizeLuk = useCallback(() => {
    if (!overLukInfo) return;
    if (!overLukInfo.hasLukShortage && overLukInfo.overLuk > 0) {
      setPureInt(overLukInfo.optPureInt);
      setPureLuk(overLukInfo.optPureLuk);
    } else if (overLukInfo.hasLukShortage && overLukInfo.additionalLukNeeded > 0) {
      const needed = overLukInfo.additionalLukNeeded;
      setPureLuk(overLukInfo.minLukToEquipAll);
      setPureInt((prev) => Math.max(13, prev - needed));
    }
  }, [overLukInfo]);

  const handlePureLukChange = useCallback((newLuk: number) => {
    setPureLuk(newLuk);
    const totalAP = calcTotalAP(characterLevel);
    if (totalAP === null) return;
    const lukSpend = Math.max(0, newLuk - 4);
    setPureInt(13 + Math.max(0, totalAP - lukSpend));
  }, [characterLevel]);

  const updateItem = useCallback((id: string, updated: ItemData) => {
    setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const saveItemToLibrary = useCallback((item: ItemData) => {
    libraryStore.save(item);
    setLibraryItems(libraryStore.load());
  }, []);

  const toggleSaveItem = useCallback((item: ItemData) => {
    const saved = libraryStore.load();
    if (saved.some((i) => i.id === item.id)) {
      libraryStore.remove(item.id);
    } else {
      libraryStore.save(item);
    }
    setLibraryItems(libraryStore.load());
  }, []);

  const removeFromLibrary = useCallback((id: string) => {
    libraryStore.remove(id);
    setLibraryItems(libraryStore.load());
  }, []);

  const saveAllItems = useCallback(() => {
    items.forEach((item) => libraryStore.save(item));
    setLibraryItems(libraryStore.load());
  }, [items]);

  const addItem = useCallback((item: ItemData) => {
    setItems((prev) => [...prev, item]);
  }, []);

  const openAddDialog = useCallback((category: ItemCategory, slotIndex: number) => {
    // If a ring slot is clicked and slot is empty but some rings exist, just open for ring
    void slotIndex;
    setEditingItem(null);
    setDialogCategory(category);
    setDialogOpen(true);
  }, []);

  const openEditDialog = useCallback((item: ItemData) => {
    setEditingItem(item);
    setDialogCategory(undefined);
    setDialogOpen(true);
  }, []);

  const closeDialog = useCallback(() => {
    setDialogOpen(false);
    setEditingItem(null);
    setDialogCategory(undefined);
  }, []);

  const saveBuild = () => {
    if (!buildNameInput.trim()) return;
    const build: Build = {
      id: crypto.randomUUID(),
      name: buildNameInput.trim(),
      characterLevel,
      pureInt,
      pureLuk,
      items,
      mapleHeroLevel,
      meditationLevel,
      updatedAt: Date.now(),
    };
    buildsStore.save(build);
    setSavedBuilds(buildsStore.load());
    setBuildNameInput('');
    setSavingBuild(false);
  };

  const loadBuild = (build: Build) => {
    setCharacterLevel(build.characterLevel ?? 0);
    setPureInt(build.pureInt);
    setPureLuk(build.pureLuk);
    setItems(build.items);
    setMapleHeroLevel(build.mapleHeroLevel ?? 0);
    setMeditationLevel(build.meditationLevel ?? 0);
    setBuildMenuOpen(false);
  };

  const deleteBuild = (id: string) => {
    buildsStore.remove(id);
    setSavedBuilds(buildsStore.load());
  };

  const resetAll = () => {
    setCharacterLevel(0);
    setPureInt(0);
    setPureLuk(0);
    setItems([]);
    setMapleHeroLevel(0);
    setMeditationLevel(0);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ── */}
      <header className="border-b border-border bg-card/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center gap-3">
          <div className="flex items-center gap-2 flex-1">
            <span className="text-xl">⚡</span>
            <div>
              <h1 className="text-sm font-bold leading-tight text-[var(--gold)]">
                메이플플래닛 썬/콜 계산기
              </h1>
              <p className="text-xs text-muted-foreground hidden sm:block">합마 · 착용 가능 여부 · 착용 순서</p>
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              onClick={() => setBuildMenuOpen((v) => !v)}
              className="text-xs px-2.5 py-1.5 rounded border border-border hover:border-[var(--gold)]/50 hover:text-[var(--gold)] transition-colors"
            >
              빌드 {savedBuilds.length > 0 && `(${savedBuilds.length})`}
            </button>
            <button
              onClick={() => setSavingBuild((v) => !v)}
              className="text-xs px-2.5 py-1.5 rounded border border-border hover:border-[var(--gold)]/50 hover:text-[var(--gold)] transition-colors"
            >
              저장
            </button>
            <button
              onClick={resetAll}
              className="text-xs px-2.5 py-1.5 rounded border border-border text-muted-foreground hover:text-foreground transition-colors"
            >
              초기화
            </button>

            {buildMenuOpen && (
              <div className="absolute top-full right-0 mt-1 w-72 bg-card border border-border rounded-lg shadow-xl z-30 overflow-hidden">
                <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border font-semibold">
                  저장된 빌드
                </div>
                {savedBuilds.length === 0 ? (
                  <div className="px-3 py-4 text-xs text-muted-foreground text-center">저장된 빌드 없음</div>
                ) : (
                  <div className="max-h-64 overflow-y-auto">
                    {savedBuilds.map((b) => (
                      <div key={b.id} className="flex items-center gap-2 px-3 py-2 hover:bg-accent group">
                        <button onClick={() => loadBuild(b)} className="flex-1 text-left text-sm truncate">{b.name}</button>
                        <span className="text-xs text-muted-foreground hidden group-hover:block">
                          {new Date(b.updatedAt).toLocaleDateString()}
                        </span>
                        <button onClick={() => deleteBuild(b.id)} className="text-xs text-muted-foreground hover:text-[var(--unequipped)] px-1 shrink-0">✕</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {savingBuild && (
              <div className="absolute top-full right-0 mt-1 w-64 bg-card border border-border rounded-lg shadow-xl z-30 p-3 flex gap-2">
                <Input
                  autoFocus
                  value={buildNameInput}
                  onChange={(e) => setBuildNameInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && saveBuild()}
                  placeholder="빌드 이름 (ex. 목표 아이템)"
                  className="h-8 text-sm"
                />
                <Button size="sm" onClick={saveBuild} disabled={!buildNameInput.trim()} className="shrink-0 bg-[var(--gold)] text-black hover:bg-[var(--gold-dim)]">
                  저장
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {(buildMenuOpen || savingBuild) && (
        <div className="fixed inset-0 z-10" onClick={() => { setBuildMenuOpen(false); setSavingBuild(false); }} />
      )}

      <main className="max-w-7xl mx-auto px-4 py-5 space-y-4">
        {/* Stats card — full width above everything */}
        <Card>
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <span>👤</span>
              <span>캐릭터 순스텟</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3 space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <StatInput label="캐릭터 레벨" value={characterLevel} onChange={handleLevelChange} placeholder="레벨" />
              <StatInput label="순인트 (Pure INT)" value={pureInt} onChange={handlePureIntChange} placeholder="직접 찍은 INT" />
              <StatInput label="순럭 (Pure LUK)" value={pureLuk} onChange={handlePureLukChange} placeholder="직접 찍은 LUK" />
            </div>
            {characterLevel > 0 && (() => {
              const totalAP = calcTotalAP(characterLevel)!;
              const used = (pureInt - 13) + (pureLuk - 4);
              const remaining = totalAP - used;
              return (
                <div className="text-xs text-muted-foreground">
                  AP: 사용 {used} / 총 {totalAP}
                  {remaining > 0 && <span className="ml-1.5 text-[var(--gold)]">({remaining} 미배분)</span>}
                </div>
              );
            })()}
            {overLukInfo && (() => {
              if (!overLukInfo.hasLukShortage && overLukInfo.overLuk > 0) {
                return (
                  <button
                    onClick={handleOptimizeLuk}
                    className="text-xs px-2 py-0.5 rounded border border-sky-500/40 text-sky-400 hover:bg-sky-500/10 transition-colors self-start"
                  >
                    럭 최적화 (오버럭 {overLukInfo.overLuk} → INT)
                  </button>
                );
              }
              if (overLukInfo.hasLukShortage && overLukInfo.additionalLukNeeded > 0) {
                return (
                  <button
                    onClick={handleOptimizeLuk}
                    className="text-xs px-2 py-0.5 rounded border border-orange-500/40 text-orange-400 hover:bg-orange-500/10 transition-colors self-start"
                  >
                    럭 최적화 (INT → LUK +{overLukInfo.additionalLukNeeded})
                  </button>
                );
              }
              return null;
            })()}
            <div>
              <p className="text-xs text-muted-foreground mb-2">스킬 버프</p>
              <SkillBuffPanel
                meditationLevel={meditationLevel}
                mapleHeroLevel={mapleHeroLevel}
                onMeditationChange={setMeditationLevel}
                onMapleHeroChange={setMapleHeroLevel}
              />
            </div>
          </CardContent>
        </Card>

        <Separator />

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Avatar window */}
          <div className="flex-1 min-w-0 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-1.5">
                <span>🎽</span>
                <span>장비 창</span>
                <span className="text-xs font-normal text-muted-foreground/60">슬롯을 클릭해 아이템을 착용하세요</span>
              </h2>
              <AvatarEquipWindow
                items={items}
                result={result}
                savedIds={savedIds}
                blockedCategories={blockedCategories}
                onSlotClick={openAddDialog}
                onItemClick={openEditDialog}
                onItemRemove={removeItem}
                onItemToggleSave={toggleSaveItem}
                onSaveAll={saveAllItems}
              />
            </div>
          </div>

          {/* Result panel — fills space to the right of avatar */}
          <div className="flex-1 min-w-0">
            <div className="lg:sticky lg:top-16">
              <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-1.5">
                <span>📊</span>
                <span>계산 결과</span>
              </h2>
              <ResultPanel result={result} overLukInfo={overLukInfo} marginalInfo={marginalInfo} />
            </div>
          </div>
        </div>

        {/* Item cards — full width below, sorted by equip order */}
        {items.length > 0 && (
          <>
            <Separator />
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-1.5">
                <span>🎒</span>
                <span>장착 아이템</span>
                <span className="text-xs font-normal text-muted-foreground/60">
                  착용 {result.equippedIds.size}/{items.filter(i => !result.conflictIds.has(i.id)).length}
                  {result.conflictIds.size > 0 && ` · 충돌 ${result.conflictIds.size}`}
                </span>
              </h2>
              <div className="space-y-2">
                {[...items]
                  .sort((a, b) => {
                    const aConflict = result.conflictIds.has(a.id);
                    const bConflict = result.conflictIds.has(b.id);
                    if (aConflict !== bConflict) return aConflict ? 1 : -1;
                    const aOrder = equipResultById.get(a.id)?.order ?? Infinity;
                    const bOrder = equipResultById.get(b.id)?.order ?? Infinity;
                    return aOrder - bOrder;
                  })
                  .map((item) => {
                    const r = equipResultById.get(item.id);
                    return (
                      <ItemCard
                        key={item.id}
                        item={item}
                        equipped={r ? r.canEquip : null}
                        isConflict={result.conflictIds.has(item.id)}
                        equipOrder={r?.order}
                        effectiveLuk={r?.effectiveLukAtCheck}
                        onEdit={() => openEditDialog(item)}
                        onRemove={() => removeItem(item.id)}
                        onSave={() => saveItemToLibrary(item)}
                      />
                    );
                  })}
              </div>
            </div>
          </>
        )}
      </main>

      <footer className="border-t border-border mt-16 py-4 text-center text-xs text-muted-foreground">
        메이플플래닛 썬/콜 합마 계산기 · 비공식 팬 사이트
      </footer>

      <AddItemDialog
        open={dialogOpen}
        onClose={closeDialog}
        onAdd={addItem}
        onUpdate={(updated) => updateItem(updated.id, updated)}
        onRemove={removeItem}
        onRemoveFromLibrary={removeFromLibrary}
        libraryItems={libraryItems}
        blockedCategories={blockedCategories}
        defaultCategory={dialogCategory}
        editItem={editingItem}
      />
    </div>
  );
}
