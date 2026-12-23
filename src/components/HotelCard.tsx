import { useState } from 'react';
import { Building2, MapPin, Star } from 'lucide-react';
import type { HotelOption } from '../types';

interface HotelCardProps {
  hotel: HotelOption;
  onBook: (hotel: HotelOption) => void;
  onViewOnMap?: (hotel: HotelOption) => void;
}

export function HotelCard({ hotel, onBook, onViewOnMap }: HotelCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden hover:border-[#CBD5E1] hover:shadow-md transition-all flex flex-col">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F1F5F9]">
        {!imgFailed ? (
          <img
            src={hotel.imageUrl}
            alt={hotel.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="object-cover w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#EFF6FF] to-[#E2E8F0] text-[#475569] p-6 text-center">
            <Building2 className="w-8 h-8 mb-2 text-[#2563EB]" aria-hidden="true" />
            <span className="text-sm font-semibold text-[#0F172A]">{hotel.name}</span>
            <span className="text-xs text-[#64748B] mt-0.5">{hotel.city}</span>
          </div>
        )}
      </div>

      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1.5">
          <span className="font-medium text-[#475569]">{hotel.tier}</span>
          <span aria-hidden="true">·</span>
          <span className="flex items-center gap-1 font-semibold text-[#0F172A] tabular-nums">
            <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" aria-hidden="true" />
            {hotel.rating.toFixed(1)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{hotel.roomsAvailable} left</span>
        </div>

        <h3 className="text-base font-bold text-[#0F172A] leading-snug">{hotel.name}</h3>
        <p className="text-xs text-[#64748B] mt-0.5 inline-flex items-center gap-1">
          <MapPin className="w-3 h-3 shrink-0 text-[#2563EB]" aria-hidden="true" />
          <span className="truncate">{hotel.area}</span>
        </p>
        <p className="text-sm text-[#475569] mt-2.5 line-clamp-2 flex-1">{hotel.description}</p>

        <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
          <div className="shrink-0">
            <span className="text-lg font-bold text-[#0F172A] tabular-nums">
              ₹{hotel.pricePerNight.toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-[#64748B]"> / night</span>
          </div>
          <div className="flex items-center gap-1.5">
            {onViewOnMap ? (
              <button
                type="button"
                onClick={() => onViewOnMap(hotel)}
                aria-label={`View ${hotel.name} on map`}
                className="px-2.5 py-2 text-xs font-semibold text-[#475569] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:text-[#2563EB] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                Map
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onBook(hotel)}
              className="px-3.5 py-2 text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#2563EB] hover:text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Book Stay
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
