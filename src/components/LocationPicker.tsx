import { useEffect, useMemo, useRef, useState } from 'react';
import { Bus, Hotel, MapPin, Plane, TrainFront, X } from 'lucide-react';
import { getLocationSubtitle, TRAVEL_LOCATIONS } from '../data/locations';
import type { ServiceCategory } from '../types';

interface LocationPickerProps {
  value: string;
  onChange: (value: string) => void;
  category: ServiceCategory;
  placeholder?: string;
  inputClassName?: string;
  ariaLabel?: string;
}

/**
 * Searchable real-location picker showing 26 Indian cities with mode-aware
 * real airports (IATA), railway stations (IRCTC), and bus terminals.
 */
export function LocationPicker({
  value,
  onChange,
  category,
  placeholder = 'Select city',
  inputClassName,
  ariaLabel,
}: LocationPickerProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return TRAVEL_LOCATIONS;
    return TRAVEL_LOCATIONS.filter((loc) => {
      if (
        loc.city.toLowerCase().includes(q) ||
        loc.state.toLowerCase().includes(q) ||
        loc.airport.code.toLowerCase().includes(q) ||
        loc.airport.name.toLowerCase().includes(q)
      ) {
        return true;
      }
      if (loc.railwayStations.some((s) => s.toLowerCase().includes(q))) return true;
      if (loc.busTerminals.some((t) => t.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [value]);

  const trimmedQuery = value.trim();
  const hasExactMatch = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return true;
    return TRAVEL_LOCATIONS.some((loc) => loc.city.toLowerCase() === q);
  }, [trimmedQuery]);

  const showCustomOption = Boolean(trimmedQuery) && !hasExactMatch;
  const totalOptions = matches.length + (showCustomOption ? 1 : 0);

  const Icon =
    category === 'flight'
      ? Plane
      : category === 'train'
        ? TrainFront
        : category === 'bus'
          ? Bus
          : Hotel;

  function selectCity(city: string) {
    onChange(city);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <MapPin
        className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10"
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        aria-label={ariaLabel}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        placeholder={placeholder}
        maxLength={80}
        onFocus={() => {
          setOpen(true);
          setActiveIndex(0);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            setOpen(true);
            return;
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) => Math.min(Math.max(0, totalOptions - 1), prev + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((prev) => Math.max(0, prev - 1));
          } else if (e.key === 'Enter' && open) {
            if (showCustomOption && activeIndex === 0) {
              e.preventDefault();
              selectCity(trimmedQuery);
            } else {
              const presetIdx = showCustomOption ? activeIndex - 1 : activeIndex;
              if (matches[presetIdx]) {
                e.preventDefault();
                selectCity(matches[presetIdx].city);
              } else if (trimmedQuery) {
                e.preventDefault();
                selectCity(trimmedQuery);
              }
            }
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
        className={
          inputClassName ??
          'w-full h-11 pl-9 pr-8 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-colors'
        }
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange('');
            setOpen(true);
          }}
          aria-label="Clear location"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : null}

      {open ? (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 bg-white rounded-xl border border-[#E2E8F0] shadow-[0_14px_36px_-10px_rgba(15,23,42,0.18)] max-h-64 overflow-y-auto py-1.5"
        >
          {showCustomOption ? (
            <button
              type="button"
              role="option"
              aria-selected={activeIndex === 0}
              onMouseEnter={() => setActiveIndex(0)}
              onMouseDown={(e) => {
                e.preventDefault();
                selectCity(trimmedQuery);
              }}
              className={`w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 border-b border-[#F1F5F9] transition-colors cursor-pointer ${
                activeIndex === 0 ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
              }`}
            >
              <MapPin
                className="w-3.5 h-3.5 shrink-0 text-[#2563EB]"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#1D4ED8] truncate">
                  Use &ldquo;{trimmedQuery}&rdquo;
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Custom location entered manually
                </p>
              </div>
            </button>
          ) : null}

          {matches.length === 0 && !showCustomOption ? (
            <p className="px-3.5 py-2.5 text-xs text-[#64748B]">
              Type any city, town, station, or airport.
            </p>
          ) : (
            matches.map((loc, idx) => {
              const optionIdx = showCustomOption ? idx + 1 : idx;
              return (
                <button
                  key={loc.city}
                  type="button"
                  role="option"
                  aria-selected={optionIdx === activeIndex}
                  onMouseEnter={() => setActiveIndex(optionIdx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectCity(loc.city);
                  }}
                  className={`w-full px-3.5 py-2 text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                    optionIdx === activeIndex ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 mt-1 shrink-0 ${
                      optionIdx === activeIndex ? 'text-[#2563EB]' : 'text-[#64748B]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0F172A] truncate">
                        {loc.city}
                      </span>
                      <span className="text-[11px] font-medium text-[#64748B] shrink-0">
                        {category === 'flight' ? loc.airport.code : loc.state}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {getLocationSubtitle(loc, category)}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
