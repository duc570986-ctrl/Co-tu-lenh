import React from 'react';
import { Structure, StructureType } from '../game/types';

interface StructureIconProps {
  type: StructureType;
  side: 'player' | 'enemy';
  className?: string;
}

export const StructureGlyph: React.FC<StructureIconProps> = ({
  type,
  side,
  className = 'w-full h-full',
}) => {
  const accent = side === 'player' ? '#38BDF8' : '#FB7185';
  const stroke = side === 'player' ? '#0C4A6E' : '#881337';

  if (type === 'trench') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        {/* Sandbag / fortified trench bunker perimeter hugging tile edges */}
        <rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="8"
          fill="rgba(15, 23, 42, 0.28)"
          stroke="#D6B26D"
          strokeWidth="4.5"
          strokeDasharray="10 4"
        />
        {/* Corner reinforced steel brackets */}
        <path d="M5 17 L5 5 L17 5" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M47 5 L59 5 L59 17" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M5 47 L5 59 L17 59" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M47 59 L59 59 L59 47" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'wall') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        {/* Concrete & steel fortified wall barricade */}
        <rect
          x="6"
          y="18"
          width="52"
          height="28"
          rx="3"
          fill="#64748B"
          stroke={stroke}
          strokeWidth="2.5"
        />
        {/* Diagonal hazard stripes */}
        <path
          d="M14 46 L26 18 M28 46 L40 18 M42 46 L54 18"
          stroke="#334155"
          strokeWidth="5"
        />
        {/* Reinforced top steel rail */}
        <rect x="6" y="18" width="52" height="5" fill="#94A3B8" />
        <rect x="6" y="41" width="52" height="5" fill={accent} fillOpacity="0.8" />
        {/* Dragon's teeth bollards */}
        <polygon points="15,18 20,10 25,18" fill="#CBD5E1" stroke="#334155" strokeWidth="1.5" />
        <polygon points="27,18 32,10 37,18" fill="#CBD5E1" stroke="#334155" strokeWidth="1.5" />
        <polygon points="39,18 44,10 49,18" fill="#CBD5E1" stroke="#334155" strokeWidth="1.5" />
      </svg>
    );
  }

  // Pontoon bridge spanning Deep River north-to-south
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Dual side buoyancy pontoons */}
      <rect x="10" y="2" width="7" height="60" rx="2.5" fill={accent} stroke={stroke} strokeWidth="1.5" />
      <rect x="47" y="2" width="7" height="60" rx="2.5" fill={accent} stroke={stroke} strokeWidth="1.5" />
      {/* Wooden/steel bridge deck planks */}
      <rect x="15" y="1" width="34" height="62" fill="#B4834D" stroke="#5C3D1E" strokeWidth="2" />
      {[10, 19, 28, 37, 46, 55].map((y) => (
        <line key={y} x1="16" y1={y} x2="48" y2={y} stroke="#784E24" strokeWidth="2.2" />
      ))}
      {/* Center tire tracks */}
      <line x1="25" y1="2" x2="25" y2="62" stroke="#E2E8F0" strokeWidth="1.5" strokeOpacity="0.4" strokeDasharray="5 5" />
      <line x1="39" y1="2" x2="39" y2="62" stroke="#E2E8F0" strokeWidth="1.5" strokeOpacity="0.4" strokeDasharray="5 5" />
    </svg>
  );
};

interface StructureLayerProps {
  structure: Structure;
}

export const StructureLayer: React.FC<StructureLayerProps> = ({ structure }) => {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-[5]">
      <StructureGlyph type={structure.type} side={structure.side} className="w-full h-full" />
      {/* Tiny HP pips in bottom-left */}
      <div className="absolute bottom-0.5 left-0.5 flex items-center gap-0.5 bg-slate-950/85 px-1 py-0.5 rounded-sm border border-slate-700/70">
        {Array.from({ length: structure.maxHp }).map((_, i) => (
          <span
            key={i}
            className={`w-1.5 h-1.5 rounded-xs ${
              i < structure.hp
                ? structure.side === 'player'
                  ? 'bg-sky-300'
                  : 'bg-rose-300'
                : 'bg-slate-700'
            }`}
          />
        ))}
      </div>
    </div>
  );
};
