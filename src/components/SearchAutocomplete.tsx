import { KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Building2, HeartHandshake, Search, Tag, X } from 'lucide-react';

export interface SearchSuggestion {
  id: string;
  kind: 'organization' | 'campaign' | 'category';
  entityId?: number;
  organizationId?: number;
  label: string;
  sublabel: string;
  category: string;
}

interface SearchAutocompleteProps {
  scope: 'organizations' | 'campaigns';
  value: string;
  onChange: (nextValue: string) => void;
  onSelectSuggestion: (suggestion: SearchSuggestion) => void;
  placeholder: string;
  ariaLabel: string;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const cleanQuery = query.trim();
  if (!cleanQuery) return <>{text}</>;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(cleanQuery.toLowerCase());
  if (idx === -1) return <>{text}</>;

  return (
    <>
      {text.slice(0, idx)}
      <span className="font-semibold text-[#16A9E0] underline decoration-[#16A9E0]/50 underline-offset-2">
        {text.slice(idx, idx + cleanQuery.length)}
      </span>
      {text.slice(idx + cleanQuery.length)}
    </>
  );
}

export function SearchAutocomplete({
  scope,
  value,
  onChange,
  onSelectSuggestion,
  placeholder,
  ariaLabel,
}: SearchAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          scope,
          q: value.trim(),
        });
        const res = await fetch(`/api/public/search-suggestions?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions?: SearchSuggestion[] };
        setSuggestions(data.suggestions || []);
        setActiveIndex(-1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSuggestions([]);
        }
      } finally {
        setLoading(false);
      }
    }, 140);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, scope, open]);

  const handleSelect = (item: SearchSuggestion) => {
    setOpen(false);
    setActiveIndex(-1);
    onSelectSuggestion(item);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }

    if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (!open || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && suggestions[activeIndex]) {
      e.preventDefault();
      handleSelect(suggestions[activeIndex]);
    }
  };

  const renderIcon = (kind: SearchSuggestion['kind']) => {
    if (kind === 'category') return <Tag className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />;
    if (kind === 'campaign') return <HeartHandshake className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />;
    return <Building2 className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />;
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <Search className="w-4 h-4 text-[#D4DCE2]/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      <input
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-activedescendant={activeIndex >= 0 && suggestions[activeIndex] ? `${listboxId}-${suggestions[activeIndex].id}` : undefined}
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full pl-9 pr-9 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/60 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            setOpen(true);
          }}
          aria-label="Clear search query"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#D4DCE2] hover:text-white hover:bg-white/10"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}

      {open && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[#15202B] border border-white/20 rounded-xl shadow-2xl overflow-hidden"
        >
          {loading && suggestions.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[#D4DCE2]">Searching verified causes...</div>
          ) : suggestions.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[#D4DCE2]">
              No direct suggestions for &ldquo;{value.trim()}&rdquo;. Keep typing or press Enter to filter all listings.
            </div>
          ) : (
            <ul className="divide-y divide-white/10 max-h-72 overflow-y-auto">
              {suggestions.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <li key={item.id} id={`${listboxId}-${item.id}`} role="option" aria-selected={isActive}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(item);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                        isActive ? 'bg-[#16A9E0]/20' : 'hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="mt-0.5">{renderIcon(item.kind)}</span>
                        <div className="min-w-0">
                          <p className="text-sm text-white truncate">
                            <HighlightMatch text={item.label} query={value} />
                          </p>
                          <p className="text-xs text-[#D4DCE2] truncate mt-0.5">{item.sublabel}</p>
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#D4DCE2]/70 shrink-0" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
