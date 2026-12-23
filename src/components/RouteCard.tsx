import { ArrowRight, Bus, Plane, Radio, Star, TrainFront } from 'lucide-react';
import type { RouteOption } from '../types';

interface RouteCardProps {
  route: RouteOption;
  onSelect: (route: RouteOption) => void;
  onTrack: (route: RouteOption) => void;
}

export function RouteCard({ route, onSelect, onTrack }: RouteCardProps) {
  const Icon =
    route.category === 'bus'
      ? Bus
      : route.category === 'train'
        ? TrainFront
        : Plane;

  const isDelayed = route.delayMinutes > 0;

  return (
    <article className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#CBD5E1] hover:shadow-md transition-all p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        {/* Operator & Class */}
        <div className="flex items-start gap-3.5 min-w-0 lg:w-64 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#0F172A] truncate">{route.operator}</h3>
            <p className="text-xs text-[#64748B] mt-0.5 truncate">
              {route.code} · {route.serviceClass}
            </p>
            <div className="flex items-center gap-2 text-xs text-[#64748B] mt-1.5">
              <span className="flex items-center gap-1 font-semibold text-[#0F172A] tabular-nums">
                <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" aria-hidden="true" />
                {route.rating.toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span className={isDelayed ? 'text-[#B45309] font-medium' : 'text-[#059669] font-medium'}>
                {isDelayed ? `Delayed ${route.delayMinutes}m` : route.status}
              </span>
            </div>
          </div>
        </div>

        {/* Schedule */}
        <div className="flex items-center gap-4 sm:gap-6 flex-1 min-w-0">
          <div className="min-w-0">
            <p className="text-xl font-bold text-[#0F172A] tabular-nums leading-none">
              {route.departureTime}
            </p>
            <p className="text-xs font-medium text-[#334155] mt-1">{route.origin}</p>
            {route.stops[0] ? (
              <p className="text-[11px] text-[#64748B] truncate max-w-[140px]" title={route.stops[0]}>
                {route.stops[0]}
              </p>
            ) : null}
          </div>

          <div className="flex-1 flex flex-col items-center min-w-[90px]">
            <span className="text-xs font-medium text-[#64748B] tabular-nums">{route.duration}</span>
            <div className="w-full flex items-center gap-1.5 my-1">
              <span className="h-px flex-1 bg-[#CBD5E1]" />
              <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
            </div>
            <span className="text-[11px] text-[#64748B] truncate max-w-[160px]">
              {route.stops.length > 2 ? `${route.stops.length - 2} stops` : 'Non-stop'}
            </span>
          </div>

          <div className="text-right min-w-0">
            <p className="text-xl font-bold text-[#0F172A] tabular-nums leading-none">
              {route.arrivalTime}
            </p>
            <p className="text-xs font-medium text-[#334155] mt-1">{route.destination}</p>
            {route.stops[route.stops.length - 1] ? (
              <p
                className="text-[11px] text-[#64748B] truncate max-w-[140px] ml-auto"
                title={route.stops[route.stops.length - 1]}
              >
                {route.stops[route.stops.length - 1]}
              </p>
            ) : null}
          </div>
        </div>

        {/* Price & Actions */}
        <div className="flex sm:flex-row lg:flex-col items-center lg:items-end justify-between gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#F1F5F9] shrink-0 lg:w-44">
          <div className="lg:text-right">
            <p className="text-xl font-bold text-[#0F172A] tabular-nums leading-none">
              ₹{route.price.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-[#64748B] mt-1">per traveler</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onTrack(route)}
              className="px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              Track
            </button>
            <button
              type="button"
              onClick={() => onSelect(route)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Select Seats
            </button>
          </div>
        </div>
      </div>

      {/* Quiet unboxed amenities footer */}
      <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
        {route.amenities.map((amenity, idx) => (
          <span key={amenity} className="inline-flex items-center gap-3">
            {idx > 0 ? <span aria-hidden="true">·</span> : null}
            <span>{amenity}</span>
          </span>
        ))}
      </div>
    </article>
  );
}
