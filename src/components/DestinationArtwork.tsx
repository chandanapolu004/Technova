import { useState } from 'react';
import { Compass } from 'lucide-react';
import { IMAGE_ASSETS } from '../data/destinations.ts';

interface DestinationArtworkProps {
  imageKey: string;
  imageUrl?: string;
  title: string;
  subtitle?: string;
  coordinates?: string;
  className?: string;
  imgClassName?: string;
}

export function DestinationArtwork({
  imageKey,
  imageUrl,
  title,
  subtitle,
  coordinates,
  className = '',
  imgClassName = '',
}: DestinationArtworkProps) {
  const [failed, setFailed] = useState(false);
  const resolvedUrl = imageUrl || IMAGE_ASSETS[imageKey];

  if (resolvedUrl && !failed) {
    return (
      <div className={`relative overflow-hidden bg-sky-50 ${className}`}>
        <img
          src={resolvedUrl}
          alt={title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] ${imgClassName}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-sky-100 via-white to-teal-100 flex flex-col justify-between p-5 select-none ${className}`}
    >
      <svg
        viewBox="0 0 400 240"
        fill="none"
        className="absolute inset-0 w-full h-full opacity-55 pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M-20 175C55 120 125 210 215 150C295 95 345 140 430 85"
          stroke="#0EA5E9"
          strokeWidth="1.2"
          strokeOpacity="0.45"
        />
        <path
          d="M-10 205C70 150 150 225 245 170C325 125 365 165 435 120"
          stroke="#0D9488"
          strokeWidth="1.2"
          strokeOpacity="0.4"
        />
        <path
          d="M15 45C95 25 155 85 245 45C315 15 360 45 420 20"
          stroke="#0284C7"
          strokeWidth="1"
          strokeOpacity="0.25"
        />
        <circle cx="315" cy="70" r="34" stroke="#14B8A6" strokeWidth="1" strokeOpacity="0.3" />
        <circle cx="315" cy="70" r="56" stroke="#0EA5E9" strokeWidth="0.8" strokeOpacity="0.2" strokeDasharray="4 4" />
      </svg>

      <div className="relative flex items-center justify-between text-sky-700/80">
        <Compass className="w-5 h-5" />
        {coordinates && <span className="font-mono text-[11px] tabular-nums">{coordinates}</span>}
      </div>

      <div className="relative">
        <p className="font-display font-semibold text-lg text-slate-900 leading-tight">{title}</p>
        {subtitle && <p className="text-xs text-slate-600 mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}
