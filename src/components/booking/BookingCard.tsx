"use client";

export interface BookingCardOption {
  name: string;
  pricePerNight: number;
  rating: number;
  location: string;
  keyAmenities: string[];
  imageUrl?: string;
}

interface BookingCardProps {
  option: BookingCardOption;
  index: number;
  onBook: () => void;
}

export function BookingCard({ option, index, onBook }: BookingCardProps) {
  return (
    <div className="group rounded-xl border bg-card overflow-hidden transition-all hover:shadow-lg hover:-translate-y-0.5">
      {/* Image placeholder */}
      <div className="flex h-36 items-center justify-center bg-gradient-to-br from-indigo-100 to-purple-100 text-4xl dark:from-indigo-950 dark:to-purple-950">
        🏨
      </div>

      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between">
          <h3 className="font-semibold leading-tight">{option.name}</h3>
          <span className="shrink-0 text-xs text-muted-foreground">
            #{index + 1}
          </span>
        </div>

        {/* Stats row */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="flex items-center gap-1">
            ⭐ <span className="font-medium">{option.rating}</span>/10
          </span>
          <span className="flex items-center gap-1">
            💰 <span className="font-medium">${option.pricePerNight}</span>
            <span className="text-xs text-muted-foreground">/night</span>
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            📍 {option.location}
          </span>
        </div>

        {/* Amenities */}
        <div className="flex flex-wrap gap-1">
          {option.keyAmenities?.slice(0, 4).map((amenity, i) => (
            <span
              key={i}
              className="px-2 py-0.5 bg-secondary text-secondary-foreground rounded-full text-[11px]"
            >
              {amenity}
            </span>
          ))}
          {(option.keyAmenities?.length ?? 0) > 4 && (
            <span className="px-2 py-0.5 text-[11px] text-muted-foreground">
              +{option.keyAmenities!.length - 4} more
            </span>
          )}
        </div>

        <button
          onClick={onBook}
          className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
        >
          Book This Hotel
        </button>
      </div>
    </div>
  );
}
