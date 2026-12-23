import { useMemo, useState } from 'react';
import { Check, Compass, Sparkles } from 'lucide-react';
import type { ServiceCategory } from '../types';

export const SEAT_ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'] as const;
export const SEAT_COLS = [1, 2, 3, 4] as const;
const REAR_ROW_COLS = [1, 2] as const;

export function getColsForRow(row: (typeof SEAT_ROWS)[number]): readonly number[] {
  return row === 'M' ? REAR_ROW_COLS : SEAT_COLS;
}

type SeatPreference = 'all' | 'window' | 'aisle' | 'front';

interface SeatBlueprintProps {
  category: ServiceCategory;
  passengers: number;
  selectedSeats: string[];
  occupiedSeats: string[];
  loading: boolean;
  onToggleSeat: (seatId: string) => void;
  onSelectSeats: (seatIds: string[]) => void;
}

function getSeatPositionLabel(seatId: string, category: ServiceCategory): string {
  const row = seatId[0];
  const col = Number(seatId[1]);
  const isRearRow = row === 'M';
  const side = isRearRow ? 'Rear' : col === 1 || col === 4 ? 'Window' : 'Aisle';
  const zone =
    row === 'A' || row === 'B' || row === 'C' || row === 'D'
      ? category === 'flight'
        ? 'Front cabin'
        : 'Front section'
      : row === 'E' || row === 'F' || row === 'G' || row === 'H'
        ? category === 'flight'
          ? 'Over wing'
          : 'Middle section'
        : category === 'flight'
          ? 'Rear cabin'
          : 'Back section';
  return `${side} · ${zone}`;
}

function matchesPreference(seatId: string, pref: SeatPreference): boolean {
  if (pref === 'all') return true;
  const row = seatId[0];
  const col = Number(seatId[1]);
  if (pref === 'window') return row !== 'M' && (col === 1 || col === 4);
  if (pref === 'aisle') return row !== 'M' && (col === 2 || col === 3);
  return row === 'A' || row === 'B' || row === 'C' || row === 'D';
}

export function SeatBlueprint({
  category,
  passengers,
  selectedSeats,
  occupiedSeats,
  loading,
  onToggleSeat,
  onSelectSeats,
}: SeatBlueprintProps) {
  const [preference, setPreference] = useState<SeatPreference>('all');

  const allSeatIds = useMemo(() => {
    const ids: string[] = [];
    for (const r of SEAT_ROWS) {
      for (const c of getColsForRow(r)) {
        ids.push(`${r}${c}`);
      }
    }
    return ids;
  }, []);

  const totalSeats = allSeatIds.length;
  const bookedCount = useMemo(
    () => allSeatIds.filter((id) => occupiedSeats.includes(id)).length,
    [allSeatIds, occupiedSeats]
  );
  const openCount = Math.max(0, totalSeats - bookedCount);

  const prefMatchingOpen = useMemo(
    () => allSeatIds.filter((id) => !occupiedSeats.includes(id) && matchesPreference(id, preference)),
    [allSeatIds, occupiedSeats, preference]
  );

  const frontLabel =
    category === 'flight'
      ? 'Front · Cockpit'
      : category === 'bus'
        ? 'Front · Driver'
        : 'Coach Front';

  const rearLabel =
    category === 'flight'
      ? 'Rear Cabin (50 seats total)'
      : category === 'bus'
        ? 'Back Row (50 seats total)'
        : 'Coach Rear (50 seats total)';

  function handleQuickPick() {
    if (loading || openCount === 0) return;
    // Prefer seats matching the selected comfort filter, then fall back to any open seat
    const fallbackOpen = allSeatIds.filter(
      (id) => !occupiedSeats.includes(id) && !prefMatchingOpen.includes(id)
    );
    const candidates = [...prefMatchingOpen, ...fallbackOpen];
    onSelectSeats(candidates.slice(0, passengers));
  }

  function renderSeatButton(seatId: string, wide = false) {
    const isBooked = occupiedSeats.includes(seatId);
    const isSelected = selectedSeats.includes(seatId);
    const isHighlighted =
      !isBooked &&
      !isSelected &&
      preference !== 'all' &&
      matchesPreference(seatId, preference);
    const posLabel = getSeatPositionLabel(seatId, category);

    return (
      <button
        key={seatId}
        type="button"
        disabled={isBooked}
        onClick={() => onToggleSeat(seatId)}
        title={`${seatId} · ${posLabel} · ${
          isBooked ? 'Booked' : isSelected ? 'Selected' : 'Available'
        }`}
        aria-label={`Seat ${seatId}, ${posLabel}, ${
          isBooked ? 'booked' : isSelected ? 'selected' : 'available'
        }`}
        className={`relative h-9 ${wide ? 'px-3' : ''} rounded-lg border text-[11px] font-bold tabular-nums flex flex-col items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2563EB] ${
          isBooked
            ? 'bg-[#E2E8F0] border-[#CBD5E1] text-[#94A3B8] cursor-not-allowed'
            : isSelected
              ? 'bg-[#2563EB] border-[#1D4ED8] text-white cursor-pointer scale-[1.03]'
              : isHighlighted
                ? 'bg-[#EFF6FF] border-[#2563EB] ring-1 ring-[#60A5FA]/60 text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer'
                : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#2563EB] hover:bg-[#F8FAFC] cursor-pointer'
        }`}
      >
        <span
          aria-hidden="true"
          className={`${wide ? 'w-10' : 'w-6'} h-1 rounded-full mb-0.5 ${
            isBooked
              ? 'bg-[#CBD5E1]'
              : isSelected
                ? 'bg-white/70'
                : isHighlighted
                  ? 'bg-[#60A5FA]'
                  : 'bg-[#CBD5E1]'
          }`}
        />
        <span className="leading-none inline-flex items-center gap-0.5">
          {isSelected ? <Check className="w-2.5 h-2.5" aria-hidden="true" /> : null}
          {seatId}
        </span>
      </button>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Section Heading */}
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            Seat Blueprint
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
            {openCount} open · {bookedCount} booked · {totalSeats} seats
          </p>
        </div>
        <button
          type="button"
          onClick={handleQuickPick}
          disabled={loading || openCount === 0}
          className="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] disabled:opacity-50 text-[#1D4ED8] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3 h-3" aria-hidden="true" />
          Auto-pick
        </button>
      </div>

      {/* Interactive Comfort Preference Segmented Control */}
      <div
        role="group"
        aria-label="Highlight preferred seat type"
        className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#F1F5F9] mb-3"
      >
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'window', label: 'Window' },
            { id: 'aisle', label: 'Aisle' },
            { id: 'front', label: 'Front' },
          ] as const
        ).map((opt) => {
          const active = preference === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPreference(opt.id)}
              className={`py-1.5 px-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Blueprint Drafting Schematic */}
      <div
        className="relative rounded-2xl border border-[#BFDBFE] p-3.5 flex-1 flex flex-col justify-between"
        style={{
          backgroundColor: '#F0F7FF',
          backgroundImage:
            'linear-gradient(to right, rgba(37, 99, 235, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(37, 99, 235, 0.06) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        {loading ? (
          <div className="py-16 text-center">
            <p className="text-xs font-medium text-[#1E40AF]">
              Loading live 50-seat layout...
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            {/* Scrollable Vehicle Nose / 50-Seat Schematic */}
            <div className="w-full max-h-[420px] overflow-y-auto px-1 flex justify-center">
              <div
                className={`w-full max-w-[252px] bg-white/95 border border-[#93C5FD] ${
                  category === 'flight'
                    ? 'rounded-t-[60px] rounded-b-2xl pt-5 pb-4 px-3.5'
                    : category === 'bus'
                      ? 'rounded-t-3xl rounded-b-xl pt-4 pb-3.5 px-3.5'
                      : 'rounded-xl pt-3.5 pb-3.5 px-3.5'
                }`}
              >
                {/* Front Indicator */}
                <div className="flex items-center justify-between border-b border-dashed border-[#BFDBFE] pb-2 mb-3">
                  <span className="text-[11px] font-semibold text-[#1E40AF] tracking-wide">
                    {frontLabel}
                  </span>
                  {category === 'bus' ? (
                    <span
                      title="Driver position"
                      className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="w-3.5 h-3.5"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="8" />
                        <circle cx="12" cy="12" r="2" />
                        <path d="M12 10V4M10.3 13l-5.2 3M13.7 13l5.2 3" />
                      </svg>
                    </span>
                  ) : category === 'flight' ? (
                    <span className="text-[10px] font-medium text-[#64748B]">
                      Exit ↑
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium text-[#64748B]">
                      Door
                    </span>
                  )}
                </div>

                {/* Column Guide Labels */}
                <div className="grid grid-cols-[1fr_1fr_20px_1fr_1fr] gap-1.5 text-center mb-1.5">
                  <span className="text-[10px] font-medium text-[#64748B]">Win</span>
                  <span className="text-[10px] font-medium text-[#64748B]">Aisle</span>
                  <span aria-hidden="true" />
                  <span className="text-[10px] font-medium text-[#64748B]">Aisle</span>
                  <span className="text-[10px] font-medium text-[#64748B]">Win</span>
                </div>

                {/* Rows A to L (48 seats) + Rear Row M (2 seats) = 50 seats */}
                <div className="space-y-1.5 relative">
                  {SEAT_ROWS.map((rowLabel) => {
                    const isWingRow = category === 'flight' && (rowLabel === 'F' || rowLabel === 'G');
                    const isRearRow = rowLabel === 'M';

                    if (isRearRow) {
                      return (
                        <div
                          key={rowLabel}
                          className="relative grid grid-cols-[1fr_20px_1fr] gap-1.5 items-center pt-1.5 mt-1 border-t border-dashed border-[#E2E8F0]"
                        >
                          {renderSeatButton(`${rowLabel}1`, true)}
                          <span className="text-[10px] font-semibold text-[#94A3B8] text-center select-none">
                            {rowLabel}
                          </span>
                          {renderSeatButton(`${rowLabel}2`, true)}
                        </div>
                      );
                    }

                    return (
                      <div
                        key={rowLabel}
                        className="relative grid grid-cols-[1fr_1fr_20px_1fr_1fr] gap-1.5 items-center"
                      >
                        {/* Subtle side wing markers on flights */}
                        {isWingRow ? (
                          <>
                            <span
                              aria-hidden="true"
                              className="hidden sm:block absolute -left-3.5 top-1/2 -translate-y-1/2 w-2 h-7 rounded-l-sm bg-[#DBEAFE] border border-r-0 border-[#93C5FD]"
                            />
                            <span
                              aria-hidden="true"
                              className="hidden sm:block absolute -right-3.5 top-1/2 -translate-y-1/2 w-2 h-7 rounded-r-sm bg-[#DBEAFE] border border-l-0 border-[#93C5FD]"
                            />
                          </>
                        ) : null}

                        {/* Left side seats (1, 2) */}
                        {renderSeatButton(`${rowLabel}1`)}
                        {renderSeatButton(`${rowLabel}2`)}

                        {/* Center Aisle Row Marker */}
                        <span className="text-[10px] font-semibold text-[#94A3B8] text-center select-none">
                          {rowLabel}
                        </span>

                        {/* Right side seats (3, 4) */}
                        {renderSeatButton(`${rowLabel}3`)}
                        {renderSeatButton(`${rowLabel}4`)}
                      </div>
                    );
                  })}
                </div>

                {/* Rear Label */}
                <div className="border-t border-dashed border-[#BFDBFE] mt-3 pt-2 text-center">
                  <span className="text-[10px] font-medium text-[#64748B]">
                    {rearLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Compact Legend */}
            <div className="flex items-center justify-center gap-4 mt-3 text-[11px] text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-white border border-[#94A3B8]" />
                Open
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[#2563EB]" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[#E2E8F0] border border-[#CBD5E1]" />
                Booked
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Selected Seats Readout */}
      <div className="mt-3 pt-2.5 border-t border-[#E2E8F0]">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#0F172A] tabular-nums">
            Selected ({selectedSeats.length}/{passengers})
          </span>
          {selectedSeats.length > 0 ? (
            <button
              type="button"
              onClick={() => onSelectSeats([])}
              className="text-[11px] font-medium text-[#64748B] hover:text-[#B91C1C] cursor-pointer transition-colors"
            >
              Clear
            </button>
          ) : null}
        </div>
        {selectedSeats.length > 0 ? (
          <p className="text-xs text-[#334155] mt-1 leading-relaxed tabular-nums">
            {selectedSeats
              .slice(0, 8)
              .map((s) => `${s} (${getSeatPositionLabel(s, category).split(' · ')[0]})`)
              .join(' · ')}
            {selectedSeats.length > 8 ? ` · +${selectedSeats.length - 8} more` : ''}
          </p>
        ) : (
          <p className="text-xs text-[#64748B] mt-1">
            Tap {passengers} open seat{passengers > 1 ? 's' : ''} or use Auto-pick to fill instantly.
          </p>
        )}
      </div>
    </div>
  );
}
