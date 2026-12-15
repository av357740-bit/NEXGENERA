import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { isHindiLike, type Language } from '../context/AppContext';

export interface ProFilterOption {
  value: string;
  label: string;
}

export interface ProFilterGroup {
  id: string;
  label: string;
  value: string;
  defaultValue?: string;
  options: ProFilterOption[];
  onChange: (value: string) => void;
}

export interface ProFilterTab {
  id: string;
  label: string;
}

export type ProFilterAccent = 'blue' | 'teal' | 'violet' | 'indigo';

interface ProFilterBarProps {
  accent?: ProFilterAccent;
  lang: Language;
  search: string;
  searchPlaceholder: string;
  onSearchChange: (val: string) => void;
  tabs?: ProFilterTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  defaultTabId?: string;
  filters?: ProFilterGroup[];
  sortOptions?: ProFilterOption[];
  sortValue?: string;
  defaultSortValue?: string;
  onSortChange?: (val: string) => void;
  totalCount?: number;
  loading?: boolean;
  onResetAll: () => void;
  extraRightSlot?: React.ReactNode;
}

const ACCENT_STYLES: Record<
  ProFilterAccent,
  {
    tabActive: string;
    btnActive: string;
    chipBg: string;
    focusBorder: string;
    applyBg: string;
    optionActive: string;
    checkColor: string;
  }
> = {
  blue: {
    tabActive: 'bg-[#007DA8] text-white dark:bg-[#007DA8] shadow-xs',
    btnActive:
      'border-[#007DA8]/70 bg-cyan-50/80 text-[#014F6E] dark:border-[#01E8FC]/60 dark:bg-cyan-950/50 dark:text-[#01E8FC]',
    chipBg:
      'bg-cyan-50 text-[#014F6E] border-cyan-200 dark:bg-cyan-950/50 dark:text-[#7DD3FC] dark:border-cyan-800/80',
    focusBorder: 'focus:border-[#007DA8] focus:ring-2 focus:ring-[#007DA8]/20',
    applyBg: 'bg-[#007DA8] hover:bg-[#006285] text-white',
    optionActive: 'bg-cyan-50 text-[#014F6E] font-semibold dark:bg-cyan-950/60 dark:text-[#01E8FC]',
    checkColor: 'text-[#007DA8] dark:text-[#01E8FC]',
  },
  teal: {
    tabActive: 'bg-teal-700 text-white dark:bg-teal-600 shadow-xs',
    btnActive:
      'border-teal-500/70 bg-teal-50/80 text-teal-800 dark:border-teal-500/60 dark:bg-teal-950/50 dark:text-teal-300',
    chipBg:
      'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-200 dark:border-teal-800/80',
    focusBorder: 'focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15',
    applyBg: 'bg-teal-700 hover:bg-teal-800 text-white',
    optionActive: 'bg-teal-50 text-teal-800 font-semibold dark:bg-teal-950/60 dark:text-teal-300',
    checkColor: 'text-teal-600 dark:text-teal-400',
  },
  violet: {
    tabActive: 'bg-violet-700 text-white dark:bg-violet-600 shadow-xs',
    btnActive:
      'border-violet-500/70 bg-violet-50/80 text-violet-800 dark:border-violet-500/60 dark:bg-violet-950/50 dark:text-violet-300',
    chipBg:
      'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/50 dark:text-violet-200 dark:border-violet-800/80',
    focusBorder: 'focus:border-violet-500 focus:ring-2 focus:ring-violet-500/15',
    applyBg: 'bg-violet-700 hover:bg-violet-800 text-white',
    optionActive:
      'bg-violet-50 text-violet-800 font-semibold dark:bg-violet-950/60 dark:text-violet-300',
    checkColor: 'text-violet-600 dark:text-violet-400',
  },
  indigo: {
    tabActive: 'bg-indigo-700 text-white dark:bg-indigo-600 shadow-xs',
    btnActive:
      'border-indigo-500/70 bg-indigo-50/80 text-indigo-800 dark:border-indigo-500/60 dark:bg-indigo-950/50 dark:text-indigo-300',
    chipBg:
      'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-800/80',
    focusBorder: 'focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15',
    applyBg: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    optionActive:
      'bg-indigo-50 text-indigo-800 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300',
    checkColor: 'text-indigo-600 dark:text-indigo-400',
  },
};

const PopoverDropdown: React.FC<{
  label: string;
  value: string;
  defaultValue: string;
  options: ProFilterOption[];
  onChange: (val: string) => void;
  accent: ProFilterAccent;
  icon?: React.ReactNode;
  alignRight?: boolean;
}> = ({ label, value, defaultValue, options, onChange, accent, icon, alignRight }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const style = ACCENT_STYLES[accent];

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const activeOpt = options.find((o) => o.value === value) || options[0];
  const isModified = value !== defaultValue;

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
          isModified
            ? style.btnActive
            : 'border-slate-200/90 bg-slate-50/80 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:border-slate-700'
        }`}
      >
        {icon}
        <span className="text-slate-500 dark:text-slate-400 font-medium">{label}:</span>
        <span className="max-w-[130px] truncate">{activeOpt?.label || value}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className={`absolute top-full z-40 mt-1.5 max-h-64 min-w-[200px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-[#0F172A] ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                  selected
                    ? style.optionActive
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/80'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {selected && <Check className={`h-3.5 w-3.5 shrink-0 ${style.checkColor}`} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const ProFilterBar: React.FC<ProFilterBarProps> = ({
  accent = 'blue',
  lang,
  search,
  searchPlaceholder,
  onSearchChange,
  tabs,
  activeTab,
  onTabChange,
  defaultTabId = 'all',
  filters = [],
  sortOptions = [],
  sortValue,
  defaultSortValue = 'latest',
  onSortChange,
  totalCount,
  loading,
  onResetAll,
  extraRightSlot,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const style = ACCENT_STYLES[accent];
  const isHi = isHindiLike(lang);

  // Collect active removable filter chips
  const activeChips: Array<{ id: string; label: string; onClear: () => void }> = [];
  if (search.trim()) {
    activeChips.push({
      id: 'search',
      label: `${isHi ? 'खोज' : 'Search'}: "${search.trim()}"`,
      onClear: () => onSearchChange(''),
    });
  }
  if (tabs && activeTab && activeTab !== defaultTabId && onTabChange) {
    const found = tabs.find((t) => t.id === activeTab);
    if (found) {
      activeChips.push({
        id: 'tab',
        label: found.label,
        onClear: () => onTabChange(defaultTabId),
      });
    }
  }
  for (const f of filters) {
    const def = f.defaultValue ?? 'all';
    if (f.value !== def) {
      const opt = f.options.find((o) => o.value === f.value);
      activeChips.push({
        id: f.id,
        label: `${f.label}: ${opt?.label || f.value}`,
        onClear: () => f.onChange(def),
      });
    }
  }
  if (sortOptions.length > 0 && sortValue && sortValue !== defaultSortValue && onSortChange) {
    const opt = sortOptions.find((o) => o.value === sortValue);
    activeChips.push({
      id: 'sort',
      label: `${isHi ? 'क्रम' : 'Sort'}: ${opt?.label || sortValue}`,
      onClear: () => onSortChange(defaultSortValue),
    });
  }

  const activeFilterOnlyCount =
    filters.filter((f) => f.value !== (f.defaultValue ?? 'all')).length +
    (sortValue && sortValue !== defaultSortValue ? 1 : 0);

  return (
    <>
      <div className="relative z-20 rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-xs backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/90 sm:p-4">
        {/* Optional Segmented Quick Tabs Rail (Works seamlessly on both PC & Mobile) */}
        {tabs && tabs.length > 0 && onTabChange && (
          <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`h-9 rounded-xl px-3.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? style.tabActive
                      : 'border border-slate-200/80 bg-slate-50/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Row 1: Search Input + Mobile Filter Trigger + Desktop Sort & Count */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className={`h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/70 pl-10 pr-9 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-100 ${style.focusBorder}`}
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={isHi ? 'खोज साफ़ करें' : 'Clear search'}
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Mobile Filters Drawer Trigger (<md, >=44px touch target) */}
          {(filters.length > 0 || sortOptions.length > 0) && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              data-testid="mobile-filter-trigger"
              className={`inline-flex h-11 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors md:hidden whitespace-nowrap shrink-0 cursor-pointer ${
                activeFilterOnlyCount > 0
                  ? style.btnActive
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>{isHi ? 'फ़िल्टर' : 'Filters'}</span>
              {activeFilterOnlyCount > 0 && (
                <span className="font-mono-tabular rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {activeFilterOnlyCount}
                </span>
              )}
            </button>
          )}

          {/* Desktop Sort Popover + Extra Right Slot + Live Count (>=md) */}
          <div className="hidden items-center gap-2 md:flex shrink-0">
            {sortOptions.length > 0 && sortValue && onSortChange && (
              <PopoverDropdown
                label={isHi ? 'क्रम' : 'Sort'}
                value={sortValue}
                defaultValue={defaultSortValue}
                options={sortOptions}
                onChange={onSortChange}
                accent={accent}
                icon={<ArrowUpDown className="h-3.5 w-3.5 opacity-75" />}
                alignRight
              />
            )}
            {extraRightSlot}
            {typeof totalCount === 'number' && (
              <div className="inline-flex h-10 items-center rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 font-mono-tabular text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 whitespace-nowrap">
                {loading
                  ? '...'
                  : `${totalCount} ${isHi ? 'परिणाम' : totalCount === 1 ? 'record' : 'records'}`}
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Desktop Custom Popover Filter Dropdowns (>=md) */}
        {filters.length > 0 && (
          <div className="mt-3 hidden flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80 md:flex">
            {filters.map((f) => (
              <PopoverDropdown
                key={f.id}
                label={f.label}
                value={f.value}
                defaultValue={f.defaultValue ?? 'all'}
                options={f.options}
                onChange={f.onChange}
                accent={accent}
              />
            ))}
          </div>
        )}

        {/* Row 3: Active Removable Filter Chips + 1-Click Reset */}
        {activeChips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800/80">
            {activeChips.map((chip) => (
              <span
                key={chip.id}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${style.chipBg}`}
              >
                <span className="max-w-[200px] truncate">{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.onClear}
                  aria-label={`Remove ${chip.label}`}
                  className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}

            <button
              type="button"
              onClick={onResetAll}
              className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{isHi ? 'रीसेट' : 'Reset All'}</span>
            </button>
          </div>
        )}
      </div>

      {/* ==================== MOBILE BOTTOM SHEET FILTER DRAWER (<md) ==================== */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isHi ? 'फ़िल्टर विकल्प' : 'Filter Options'}
          data-testid="mobile-filter-drawer"
          className="fixed inset-0 z-50 flex items-end bg-slate-950/60 backdrop-blur-xs md:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex max-h-[84vh] w-full flex-col rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0F172A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {isHi ? 'फ़िल्टर व क्रमबद्ध विकल्प' : 'Filters & Sorting'}
                  </h2>
                  {typeof totalCount === 'number' && (
                    <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      {totalCount} {isHi ? 'परिणाम उपलब्ध' : 'matching records'}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close filters"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {/* Sort Chips */}
              {sortOptions.length > 0 && sortValue && onSortChange && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    <span>{isHi ? 'क्रमबद्ध करें' : 'Sort By'}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {sortOptions.map((opt) => {
                      const active = opt.value === sortValue;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onSortChange(opt.value)}
                          className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                            active
                              ? style.btnActive
                              : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Filter Groups as Touch-Friendly Chip Clouds */}
              {filters.map((group) => (
                <div key={group.id}>
                  <div className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                    {group.label}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {group.options.map((opt) => {
                      const active = opt.value === group.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => group.onChange(opt.value)}
                          className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                            active
                              ? style.btnActive
                              : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2.5 border-t border-slate-200 px-5 py-4 pb-safe dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setDrawerOpen(false);
                }}
                className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isHi ? 'रीसेट' : 'Reset'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className={`h-12 flex-1 rounded-xl text-sm font-bold ${style.applyBg}`}
              >
                {isHi ? 'फ़िल्टर लागू करें' : 'Apply Filters'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
