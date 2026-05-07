'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ALL_CATEGORIES, ItemCategory, ItemData, MaplelandItem, CATEGORY_CONFIG, LibraryItem,
  BASIC_STAT_DEFS, BasicStatEntry, POTENTIAL_DEFS, PotentialLine,
} from '@/types';
import { ENGLISH_TO_KOREAN } from '@/lib/categoryMap';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import Image from 'next/image';

type SearchFilter = '전체' | ItemCategory;
const ALL_SEARCH_FILTERS: SearchFilter[] = ['전체', ...ALL_CATEGORIES];

function newItem(category: ItemCategory): ItemData {
  return {
    id: crypto.randomUUID(),
    name: '',
    alias: '',
    category,
    requiredLuk: 0,
    basicStats: [],
    potentials: [],
  };
}

// Build basicStats array from ItemStats (DB data)
function statsToBasicEntries(stats: NonNullable<MaplelandItem['stats']>): BasicStatEntry[] {
  const entries: BasicStatEntry[] = [];
  for (const def of BASIC_STAT_DEFS) {
    const val = stats[def.key as keyof typeof stats];
    if (typeof val === 'number' && val !== 0) {
      entries.push({ key: def.key, label: def.label, value: val });
    }
  }
  return entries;
}

function getPotentialIsPct(key: string, label: string): boolean {
  return POTENTIAL_DEFS.find((d) => d.key === key)?.pct ?? label.endsWith('%');
}

// ── Numeric input ──────────────────────────────────────────────────────────────
function NumInput({
  value, onChange, className, placeholder, step = 1,
}: { value: number; onChange: (v: number) => void; className?: string; placeholder?: string; step?: number }) {
  return (
    <div className={cn('relative', className)}>
      <input
        type="number"
        value={value === 0 ? '' : value}
        placeholder={placeholder ?? '0'}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className={cn(
          'w-full h-7 text-sm text-right pr-[22px] pl-2 border border-input rounded-md bg-transparent focus:outline-none focus:ring-1 focus:ring-ring',
          '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none',
        )}
      />
      <div className="absolute right-0 top-0 bottom-0 flex flex-col border-l border-input w-[18px]">
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => { e.preventDefault(); onChange(value + step); }}
          className="flex-1 flex items-center justify-center text-[8px] text-muted-foreground hover:text-foreground hover:bg-accent rounded-tr-md transition-colors leading-none"
        >▲</button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => { e.preventDefault(); onChange(value - step); }}
          className="flex-1 flex items-center justify-center text-[8px] text-muted-foreground hover:text-foreground hover:bg-accent rounded-br-md transition-colors leading-none"
        >▼</button>
      </div>
    </div>
  );
}

// ── Props ──────────────────────────────────────────────────────────────────────
interface AddItemDialogProps {
  open: boolean;
  onClose: () => void;
  onAdd: (item: ItemData) => void;
  onUpdate?: (item: ItemData) => void;
  onRemove?: (id: string) => void;
  onRemoveFromLibrary?: (id: string) => void;
  libraryItems: LibraryItem[];
  blockedCategories: ItemCategory[];
  defaultCategory?: ItemCategory;
  editItem?: ItemData | null;
}

export function AddItemDialog({
  open, onClose, onAdd, onUpdate, onRemove, onRemoveFromLibrary, libraryItems, blockedCategories, defaultCategory, editItem,
}: AddItemDialogProps) {
  const isEditMode = editItem != null;
  const [tab, setTab] = useState<'new' | 'library'>('new');
  const [searchFilter, setSearchFilter] = useState<SearchFilter>('전체');
  const [itemCategory, setItemCategory] = useState<ItemCategory>(defaultCategory ?? '무기');
  const [draft, setDraft] = useState<ItemData>(newItem(defaultCategory ?? '무기'));
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MaplelandItem[]>([]);
  const [customStatLabel, setCustomStatLabel] = useState('');
  const [showCustomStat, setShowCustomStat] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cfg = CATEGORY_CONFIG[itemCategory];

  // Initialize on open
  useEffect(() => {
    if (open) {
      setTab('new');
      if (isEditMode && editItem) {
        setDraft({ ...editItem });
        setItemCategory(editItem.category);
        setSearchFilter(editItem.category);
        setSearchQuery(editItem.alias || editItem.name);
      } else {
        const cat = defaultCategory ?? '무기';
        setItemCategory(cat);
        setSearchFilter(defaultCategory ?? '전체');
        setDraft(newItem(cat));
        setSearchQuery('');
      }
      setSearchResults([]);
      setShowCustomStat(false);
      setCustomStatLabel('');
    } else {
      setSearchQuery('');
      setSearchResults([]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Reset draft when category changes (add mode only)
  useEffect(() => {
    if (!isEditMode) {
      setDraft(newItem(itemCategory));
    } else {
      setDraft((prev) => ({ ...prev, category: itemCategory }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemCategory]);

  // ── Search ─────────────────────────────────────────────────────────────────

  // Returns all categories to include in the search (main + conflict partners)
  const getSearchCats = (filter: SearchFilter): ItemCategory[] => {
    if (filter === '전체') return [];
    const main = filter as ItemCategory;
    const conflicts = CATEGORY_CONFIG[main]?.conflicts ?? [];
    return [main, ...conflicts];
  };

  const triggerSearch = useCallback((q: string, filter: SearchFilter) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (q.length < 1) { setSearchResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q });
        const cats = getSearchCats(filter);
        if (cats.length > 0) params.set('cat', cats.join(','));
        const res = await fetch(`/api/items?${params}`);
        const data: MaplelandItem[] = await res.json();
        setSearchResults(data.slice(0, 20));
      } catch { setSearchResults([]); }
    }, 250);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = useCallback((q: string) => {
    setSearchQuery(q);
    if (!isEditMode) setDraft((prev) => ({ ...prev, name: q }));
    triggerSearch(q, searchFilter);
  }, [searchFilter, isEditMode, triggerSearch]);

  const handleFilterChange = (filter: SearchFilter) => {
    setSearchFilter(filter);
    if (filter !== '전체') setItemCategory(filter);
    triggerSearch(searchQuery, filter);
  };

  const selectMaplelandItem = (mi: MaplelandItem) => {
    if (searchFilter === '전체' && mi.stats?.category) {
      const detected = ENGLISH_TO_KOREAN[mi.stats.category];
      if (detected) { setSearchFilter(detected); setItemCategory(detected); }
    }
    const basicStats = mi.stats ? statsToBasicEntries(mi.stats) : [];
    setDraft((prev) => ({
      ...prev,
      name: mi.itemName,
      maplelandCode: mi.itemCode,
      imageUrl: mi.imageUrl ?? `https://maplestory.io/api/GMS/62/item/${mi.itemCode}/icon`,
      requiredLuk: mi.stats?.reqLUK ?? prev.requiredLuk,
      reqLevelEquip: mi.stats?.reqLevelEquip,
      basicStats,
    }));
    setSearchQuery(mi.itemName);
    setSearchResults([]);
  };

  // ── Draft mutations ────────────────────────────────────────────────────────

  const setField = <K extends keyof ItemData>(key: K, val: ItemData[K]) =>
    setDraft((prev) => ({ ...prev, [key]: val }));

  const addBasicStat = (key: string, label: string, value = 0) => {
    setDraft((prev) => ({
      ...prev,
      basicStats: [...prev.basicStats, { key, label, value }],
    }));
  };

  const updateBasicStatValue = (key: string, value: number) => {
    setDraft((prev) => ({
      ...prev,
      basicStats: prev.basicStats.map((s) => s.key === key ? { ...s, value } : s),
    }));
  };

  const removeBasicStat = (key: string) => {
    setDraft((prev) => ({
      ...prev,
      basicStats: prev.basicStats.filter((s) => s.key !== key),
    }));
  };

  const addPotentialLine = () => {
    if (draft.potentials.length >= 3) return;
    const def = POTENTIAL_DEFS[0];
    setDraft((prev) => ({
      ...prev,
      potentials: [...prev.potentials, { key: def.key, label: def.label, value: 0 }],
    }));
  };

  const updatePotentialKey = (index: number, key: string, label: string) => {
    setDraft((prev) => ({
      ...prev,
      potentials: prev.potentials.map((p, i) => i === index ? { ...p, key, label } : p),
    }));
  };

  const updatePotentialLabel = (index: number, label: string) => {
    setDraft((prev) => ({
      ...prev,
      potentials: prev.potentials.map((p, i) => i === index ? { ...p, label } : p),
    }));
  };

  const updatePotentialValue = (index: number, value: number) => {
    setDraft((prev) => ({
      ...prev,
      potentials: prev.potentials.map((p, i) => i === index ? { ...p, value } : p),
    }));
  };

  const removePotentialLine = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      potentials: prev.potentials.filter((_, i) => i !== index),
    }));
  };

  // ── Submit ─────────────────────────────────────────────────────────────────

  const handleSubmit = () => {
    if (!draft.name.trim()) return;
    const finalItem: ItemData = {
      ...draft,
      category: itemCategory,
      alias: draft.alias?.trim() || undefined,
      id: isEditMode ? editItem!.id : crypto.randomUUID(),
    };
    if (isEditMode) { onUpdate?.(finalItem); }
    else { onAdd(finalItem); }
    onClose();
  };

  const handleStartReplaceSearch = () => {
    setDraft({ id: editItem!.id, name: '', alias: '', category: itemCategory, requiredLuk: 0, basicStats: [], potentials: [] });
    setSearchQuery('');
    setSearchResults([]);
    setTab('new');
  };

  const handleSelectFromLibrary = (item: LibraryItem) => {
    if (isEditMode) {
      // Load library item into form for review; keep the current item's ID
      setDraft({ ...item, id: editItem!.id });
      setItemCategory(item.category);
      setSearchFilter(item.category);
      setSearchQuery(item.alias || item.name);
      setTab('new');
    } else {
      // Preserve original ID so the star shows as saved
      onAdd({ ...item });
      onClose();
    }
  };

  const isBlocked = (cat: ItemCategory) => !isEditMode && blockedCategories.includes(cat);

  // Available predefined basic stats not yet in draft
  const availableBasicDefs = BASIC_STAT_DEFS.filter(
    (def) => !draft.basicStats.some((s) => s.key === def.key),
  );

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{isEditMode ? '아이템 수정' : '아이템 추가'}</DialogTitle>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as 'new' | 'library')}
          className="flex-1 flex flex-col min-h-0"
        >
          <TabsList className="w-full">
            <TabsTrigger value="new" className="flex-1">
              {isEditMode ? '아이템 수정' : '새 아이템'}
            </TabsTrigger>
            <TabsTrigger value="library" className="flex-1">
              {isEditMode ? '아이템 바꾸기' : `저장된 아이템${libraryItems.length > 0 ? ` (${libraryItems.length})` : ''}`}
            </TabsTrigger>
          </TabsList>

          {/* ── New / Edit tab ── */}
          <TabsContent value="new" className="flex-1 overflow-y-auto space-y-4 pt-2">

            {/* Category selector */}
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">카테고리</Label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_SEARCH_FILTERS.map((cat) => {
                  const blocked = cat !== '전체' && isBlocked(cat);
                  const activeCats = getSearchCats(searchFilter);
                  const isActive = cat === searchFilter || (cat !== '전체' && activeCats.includes(cat as ItemCategory));
                  return (
                    <button
                      key={cat}
                      disabled={blocked}
                      onClick={() => !blocked && handleFilterChange(cat)}
                      className={cn(
                        'text-xs px-2 py-1 rounded border transition-colors',
                        blocked && 'opacity-30 cursor-not-allowed',
                        isActive
                          ? 'border-[var(--gold)] bg-[var(--gold)]/10 text-[var(--gold)]'
                          : 'border-border hover:border-[var(--gold)]/50',
                      )}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Item name / search */}
            <div className="space-y-1 relative">
              <Label className="text-xs text-muted-foreground">아이템 이름 (검색)</Label>
              <div className="flex gap-2 items-center">
                <div className="w-8 h-8 shrink-0 flex items-center justify-center rounded border border-border bg-muted/30">
                  {draft.imageUrl && (
                    <Image src={draft.imageUrl} alt={draft.name} width={28} height={28} className="object-contain" unoptimized />
                  )}
                </div>
                <Input
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="아이템 이름 입력 또는 검색"
                  className="h-8 text-sm"
                />
              </div>
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-card border border-border rounded-md shadow-lg overflow-hidden">
                  <ScrollArea className="max-h-48">
                    {searchResults.map((item) => (
                      <button
                        key={item.itemCode}
                        onClick={() => selectMaplelandItem(item)}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors text-left"
                      >
                        <Image
                          src={item.imageUrl ?? `https://maplestory.io/api/GMS/62/item/${item.itemCode}/icon`}
                          alt={item.itemName} width={24} height={24}
                          className="object-contain shrink-0" unoptimized
                        />
                        <span>{item.itemName}</span>
                        <span className="text-muted-foreground text-xs ml-auto">{item.itemNameEn}</span>
                      </button>
                    ))}
                  </ScrollArea>
                </div>
              )}
            </div>

            {/* Alias */}
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">별칭 (선택)</Label>
              <Input
                value={draft.alias ?? ''}
                onChange={(e) => setField('alias', e.target.value)}
                placeholder={draft.name || '예: 내 완드'}
                className="h-8 text-sm"
              />
            </div>

            {/* ── 요구 조건 ── */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground border-b border-border pb-1">요구 조건</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">필요 레벨</Label>
                  <NumInput
                    value={draft.reqLevelEquip ?? 0}
                    onChange={(v) => setField('reqLevelEquip', v || undefined)}
                    className="w-full"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">필요 LUK <span className="text-[var(--gold)]">*</span></Label>
                  <NumInput
                    value={draft.requiredLuk}
                    onChange={(v) => setField('requiredLuk', v)}
                    className="w-full"
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground/60">* 필요 LUK은 착용 순서 계산에 사용됩니다</p>
            </div>

            {/* ── 기본 옵션 ── */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground border-b border-border pb-1">기본 옵션</p>

              {draft.basicStats.length === 0 && (
                <p className="text-xs text-muted-foreground/50 py-1">없음 (아래에서 추가하거나 아이템을 검색해 자동 입력)</p>
              )}

              <div className="space-y-1.5">
                {draft.basicStats.map((stat) => (
                  <div key={stat.key} className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground flex-1 truncate">{stat.label}</span>
                    <NumInput
                      value={stat.value}
                      onChange={(v) => updateBasicStatValue(stat.key, v)}
                      className="w-28"
                    />
                    <button
                      onClick={() => removeBasicStat(stat.key)}
                      className="text-xs text-muted-foreground/50 hover:text-destructive shrink-0 px-1"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              {/* Add basic stat */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <select
                    value=""
                    onChange={(e) => {
                      const v = e.target.value;
                      if (!v) return;
                      if (v === '__custom__') {
                        setShowCustomStat(true);
                      } else {
                        const def = BASIC_STAT_DEFS.find((d) => d.key === v);
                        if (def) addBasicStat(def.key, def.label);
                      }
                    }}
                    className="text-xs h-7 px-2 rounded border border-dashed border-border bg-transparent text-muted-foreground cursor-pointer flex-1"
                  >
                    <option value="">+ 기본 옵션 추가</option>
                    {availableBasicDefs.map((def) => (
                      <option key={def.key} value={def.key}>{def.label}</option>
                    ))}
                    <option value="__custom__">직접 입력...</option>
                  </select>
                </div>

                {showCustomStat && (
                  <div className="flex items-center gap-2">
                    <Input
                      value={customStatLabel}
                      onChange={(e) => setCustomStatLabel(e.target.value)}
                      placeholder="옵션 이름 (예: 드래곤 데미지)"
                      className="h-7 text-xs flex-1"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && customStatLabel.trim()) {
                          addBasicStat(`custom_${Date.now()}`, customStatLabel.trim());
                          setCustomStatLabel('');
                          setShowCustomStat(false);
                        }
                        if (e.key === 'Escape') { setShowCustomStat(false); setCustomStatLabel(''); }
                      }}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs px-2"
                      onClick={() => {
                        if (customStatLabel.trim()) addBasicStat(`custom_${Date.now()}`, customStatLabel.trim());
                        setCustomStatLabel('');
                        setShowCustomStat(false);
                      }}
                    >확인</Button>
                    <button onClick={() => { setShowCustomStat(false); setCustomStatLabel(''); }} className="text-xs text-muted-foreground px-1">✕</button>
                  </div>
                )}
              </div>
            </div>

            {/* ── 잠재 옵션 ── */}
            {cfg.hasPotential && (
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-border pb-1">
                  <p className="text-xs font-semibold text-muted-foreground">잠재 옵션</p>
                  {draft.potentials.length === 0 ? (
                    <button
                      onClick={() => {
                        const def = POTENTIAL_DEFS[0];
                        setDraft((prev) => ({
                          ...prev,
                          potentials: [
                            { key: def.key, label: def.label, value: 0 },
                            { key: def.key, label: def.label, value: 0 },
                            { key: def.key, label: def.label, value: 0 },
                          ],
                        }));
                      }}
                      className="text-xs px-2 py-0.5 rounded border border-dashed border-border hover:border-[var(--gold)]/50 hover:text-[var(--gold)] text-muted-foreground transition-colors"
                    >
                      잠재능력 부여
                    </button>
                  ) : (
                    <button
                      onClick={() => setDraft((prev) => ({ ...prev, potentials: [] }))}
                      className="text-xs px-2 py-0.5 rounded border border-border hover:border-[var(--unequipped)]/50 hover:text-[var(--unequipped)] text-muted-foreground transition-colors"
                    >
                      잠재능력 제거
                    </button>
                  )}
                </div>

                {draft.potentials.length === 0 && (
                  <p className="text-xs text-muted-foreground/50 py-1">없음</p>
                )}

                <div className="space-y-1.5">
                  {draft.potentials.map((line, i) => {
                    const isPct = getPotentialIsPct(line.key, line.label);
                    const isCustom = line.key === '__custom__';
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <select
                          value={line.key}
                          onChange={(e) => {
                            const k = e.target.value;
                            const def = POTENTIAL_DEFS.find((d) => d.key === k);
                            updatePotentialKey(i, k, def?.label ?? '');
                          }}
                          className="text-xs h-7 px-2 rounded border border-border bg-transparent flex-1 min-w-0 cursor-pointer"
                        >
                          <optgroup label="── 수식 반영">
                            {POTENTIAL_DEFS.filter((d) => d.affectsFormula).map((d) => (
                              <option key={d.key} value={d.key}>{d.label}</option>
                            ))}
                          </optgroup>
                          <optgroup label="── 기타">
                            {POTENTIAL_DEFS.filter((d) => !d.affectsFormula).map((d) => (
                              <option key={d.key} value={d.key}>{d.label}</option>
                            ))}
                          </optgroup>
                          <option value="__custom__">직접 입력...</option>
                        </select>

                        {isCustom && (
                          <Input
                            value={line.label}
                            onChange={(e) => updatePotentialLabel(i, e.target.value)}
                            placeholder="옵션 이름"
                            className="h-7 text-xs w-24 shrink-0"
                          />
                        )}

                        <div className="flex items-center gap-0.5 shrink-0">
                          <span className="text-xs text-muted-foreground/60">+</span>
                          <NumInput
                            value={line.value}
                            onChange={(v) => updatePotentialValue(i, v)}
                            className="w-20"
                          />
                          {isPct && <span className="text-xs text-muted-foreground">%</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>

              </div>
            )}
          </TabsContent>

          {/* ── Library / Replace tab ── */}
          <TabsContent value="library" className="flex-1 min-h-0 flex flex-col gap-2 pt-1">
            {isEditMode && (
              <button
                onClick={handleStartReplaceSearch}
                className="w-full flex items-center gap-2 px-3 py-2.5 rounded-md border border-dashed border-border hover:border-[var(--gold)]/60 hover:text-[var(--gold)] transition-colors text-sm text-muted-foreground shrink-0"
              >
                <span className="text-base font-light leading-none">+</span>
                <span>다른 아이템 검색</span>
              </button>
            )}
            {(isEditMode ? libraryItems.filter((i) => i.category === editItem!.category) : libraryItems).length === 0 ? (
              <div className="py-8 text-center text-muted-foreground text-sm">
                {isEditMode
                  ? `저장된 ${editItem!.category} 아이템이 없습니다.`
                  : '저장된 아이템이 없습니다.'}
              </div>
            ) : (
              <ScrollArea className="flex-1">
                <div className="space-y-1 pr-2">
                  {(isEditMode ? libraryItems.filter((i) => i.category === editItem!.category) : libraryItems).map((item) => {
                    const intStat = item.basicStats.find((s) => s.key === 'incINT');
                    const intPct = item.potentials.filter((p) => p.key === 'pct_int').reduce((s, p) => s + p.value, 0);
                    return (
                      <div key={item.id} className="flex items-center gap-1">
                        <button
                          onClick={() => handleSelectFromLibrary(item)}
                          className="flex-1 flex items-center gap-3 px-3 py-2 rounded-md border border-border hover:border-[var(--gold)]/50 hover:bg-accent transition-colors text-left min-w-0"
                        >
                          {item.imageUrl && (
                            <Image src={item.imageUrl} alt={item.name} width={28} height={28} className="object-contain shrink-0" unoptimized />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate">{item.alias || item.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {item.category}
                              {intStat && ` · INT +${intStat.value}`}
                              {intPct > 0 && ` · ${intPct}%`}
                            </div>
                          </div>
                          {isEditMode && (
                            <span className="text-xs text-muted-foreground shrink-0">불러오기</span>
                          )}
                        </button>
                        {onRemoveFromLibrary && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onRemoveFromLibrary(item.id); }}
                            className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10 transition-colors"
                            title="저장 목록에서 삭제"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter className="pt-2">
          {isEditMode && onRemove && (
            <Button
              variant="outline"
              onClick={() => { onRemove(editItem!.id); onClose(); }}
              className="mr-auto border-destructive/50 text-destructive hover:bg-destructive/10"
            >
              장착해제
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>취소</Button>
          {tab === 'new' && (
            <Button
              onClick={handleSubmit}
              disabled={!draft.name.trim()}
              className="bg-[var(--gold)] text-black hover:bg-[var(--gold-dim)]"
            >
              {isEditMode ? '수정' : '추가'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
