import React from 'react';
import { Side, Unit, UnitType } from '../game/types';

interface UnitIconProps {
  type: UnitType;
  side: Side;
  isStealth?: boolean;
  className?: string;
}

function getPalette(side: Side, isStealth?: boolean) {
  if (isStealth) {
    return {
      base: '#070A0F',
      panel: '#111827',
      stroke: '#22D3EE',
      accent: '#67E8F9',
      detail: '#06B6D4',
    };
  }
  if (side === 'player') {
    return {
      base: '#0C4A6E',
      panel: '#0284C7',
      stroke: '#BAE6FD',
      accent: '#38BDF8',
      detail: '#F0F9FF',
    };
  }
  return {
    base: '#881337',
    panel: '#E11D48',
    stroke: '#FECDD3',
    accent: '#FB7185',
    detail: '#FFF1F2',
  };
}

export const UnitGlyph: React.FC<UnitIconProps> = ({
  type,
  side,
  isStealth = false,
  className = 'w-full h-full',
}) => {
  const c = getPalette(side, isStealth);

  switch (type) {
    case 'commander':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Octagonal command bunker base */}
          <polygon
            points="20,6 44,6 58,20 58,44 44,58 20,58 6,44 6,20"
            fill={c.base}
            stroke={c.stroke}
            strokeWidth="2.6"
          />
          <polygon
            points="22,12 42,12 52,22 52,42 42,52 22,52 12,42 12,22"
            fill={c.panel}
            fillOpacity="0.88"
            stroke={c.accent}
            strokeWidth="1.2"
          />
          {/* Crisp 5-point command star */}
          <polygon
            points="32,16 36.2,26.8 47.8,27.3 38.7,34.4 41.8,45.6 32,39.2 22.2,45.6 25.3,34.4 16.2,27.3 27.8,26.8"
            fill="#FDE047"
            stroke="#78350F"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'engineer':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Dual amphibious pontoon floats */}
          <rect x="8" y="13" width="12" height="38" rx="4" fill={c.base} stroke={c.stroke} strokeWidth="2.2" />
          <rect x="44" y="13" width="12" height="38" rx="4" fill={c.base} stroke={c.stroke} strokeWidth="2.2" />
          {/* Pontoon bridge deck */}
          <rect x="17" y="17" width="30" height="30" rx="3" fill={c.panel} stroke={c.stroke} strokeWidth="2" />
          {/* Deck treads */}
          <line x1="20" y1="24" x2="44" y2="24" stroke={c.stroke} strokeWidth="2" strokeOpacity="0.7" />
          <line x1="20" y1="40" x2="44" y2="40" stroke={c.stroke} strokeWidth="2" strokeOpacity="0.7" />
          {/* Center cross/wrench chevron */}
          <path
            d="M24 35 L32 27 L40 35"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="39" r="2.2" fill="#FDE68A" />
        </svg>
      );

    case 'artillery':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Stabilizer spades */}
          <path d="M16 48 L24 38 L40 38 L48 48" stroke={c.stroke} strokeWidth="3.2" strokeLinecap="round" fill="none" />
          {/* Long heavy cannon barrel */}
          <rect
            x="27"
            y="6"
            width="10"
            height="32"
            rx="2"
            fill={c.detail}
            stroke={c.base}
            strokeWidth="2.4"
          />
          {/* Muzzle brake */}
          <rect x="24" y="5" width="16" height="5" rx="1.5" fill={c.base} stroke={c.stroke} strokeWidth="1.5" />
          {/* Armored gun shield / turret */}
          <path
            d="M15 32 Q32 22 49 32 L46 46 Q32 52 18 46 Z"
            fill={c.panel}
            stroke={c.stroke}
            strokeWidth="2.4"
          />
          {/* Breech hatch */}
          <circle cx="32" cy="37" r="5" fill={c.base} stroke={c.stroke} strokeWidth="1.8" />
          <circle cx="32" cy="37" r="1.8" fill="#FBBF24" />
        </svg>
      );

    case 'anti_air':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Radar range ring subtle */}
          <circle cx="32" cy="32" r="25" fill={c.base} stroke={c.stroke} strokeWidth="2.2" />
          <circle cx="32" cy="32" r="18" fill="none" stroke={c.accent} strokeWidth="1.4" strokeDasharray="4 3" />
          {/* Twin flak barrels */}
          <rect x="22" y="7" width="6" height="24" rx="1.5" fill={c.detail} stroke={c.base} strokeWidth="1.8" />
          <rect x="36" y="7" width="6" height="24" rx="1.5" fill={c.detail} stroke={c.base} strokeWidth="1.8" />
          {/* Turret body */}
          <circle cx="32" cy="34" r="12" fill={c.panel} stroke={c.stroke} strokeWidth="2.2" />
          {/* Radar dish arc */}
          <path d="M23 44 Q32 52 41 44" fill="none" stroke="#FCD34D" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="32" cy="34" r="3.5" fill="#EF4444" stroke="#FEF2F2" strokeWidth="1.2" />
        </svg>
      );

    case 'warship':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Carrier / Destroyer hull */}
          <path
            d="M32 4 L48 16 L50 52 L42 60 L22 60 L14 52 L16 16 Z"
            fill={c.base}
            stroke={c.stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Flight deck runway */}
          <path
            d="M32 9 L44 18 L45 50 L39 55 L25 55 L19 50 L20 18 Z"
            fill={c.panel}
            fillOpacity="0.82"
          />
          {/* Runway centerline dashes */}
          <line x1="32" y1="14" x2="32" y2="50" stroke={c.detail} strokeWidth="2" strokeDasharray="5 4" />
          {/* Deck landing circle */}
          <circle cx="32" cy="36" r="8" fill="none" stroke={c.stroke} strokeWidth="1.6" strokeOpacity="0.8" />
          {/* Side bridge island */}
          <rect x="42" y="25" width="6" height="14" rx="1.5" fill={c.base} stroke={c.stroke} strokeWidth="1.4" />
        </svg>
      );

    case 'jet':
      if (isStealth) {
        return (
          <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
            {/* Iconic angular stealth flying-wing silhouette (matte black + neon cyan edge) */}
            <polygon
              points="32,4 58,39 47,43 41,38 32,48 23,38 17,43 6,39"
              fill="#070A0F"
              stroke="#22D3EE"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {/* Inner stealth facet lines */}
            <polyline
              points="32,6 32,46"
              fill="none"
              stroke="#06B6D4"
              strokeWidth="1.1"
              strokeOpacity="0.65"
            />
            <polygon
              points="32,14 44,32 32,37 20,32"
              fill="#0F172A"
              stroke="#67E8F9"
              strokeWidth="1.2"
            />
            {/* Cockpit canopy slit */}
            <polygon points="32,12 35.5,20 32,23 28.5,20" fill="#22D3EE" />
            {/* Dual plasma cyan afterburners */}
            <polygon points="26,41 29,41 27.5,56" fill="#22D3EE" fillOpacity="0.9" />
            <polygon points="35,41 38,41 36.5,56" fill="#22D3EE" fillOpacity="0.9" />
          </svg>
        );
      }

      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Twin engine exhaust glow */}
          <polygon points="25,49 29,49 27,59" fill="#FB923C" />
          <polygon points="35,49 39,49 37,59" fill="#FB923C" />
          {/* Main swept delta wings */}
          <polygon
            points="32,7 37,22 57,38 55,44 37,39 36,50 44,54 44,57 32,52 20,57 20,54 28,50 27,39 9,44 7,38 27,22"
            fill={c.panel}
            stroke={c.stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Fuselage stripe */}
          <path d="M32 9 L35 28 L32 49 L29 28 Z" fill={c.base} stroke={c.stroke} strokeWidth="1" />
          {/* Canopy */}
          <ellipse cx="32" cy="21" rx="3" ry="6.5" fill="#7DD3FC" stroke={c.base} strokeWidth="1.2" />
        </svg>
      );
  }
};

interface StackedPieceProps {
  carrier: Unit;
  cargo?: Unit;
  isSelected: boolean;
  activeSubUnitId: string | null;
  justPromoted?: boolean;
}

export const StackedPiece: React.FC<StackedPieceProps> = ({
  carrier,
  cargo,
  isSelected,
  activeSubUnitId,
  justPromoted = false,
}) => {
  const carrierDimmed = Boolean(cargo && activeSubUnitId === cargo.id);
  const cargoHighlighted = Boolean(cargo && activeSubUnitId === cargo.id);
  const isStunned = carrier.stunnedTurns > 0;

  return (
    <div className="relative w-full h-full flex items-center justify-center pointer-events-none select-none">
      {/* Base / Carrier unit (shifted slightly down-left when carrying cargo) */}
      <div
        className={`w-[74%] h-[74%] transition-transform duration-150 ${
          cargo ? '-translate-x-[10%] translate-y-[12%] scale-[0.88]' : ''
        } ${carrierDimmed || isStunned ? 'opacity-75' : 'opacity-100'} ${
          isSelected && !cargoHighlighted ? 'scale-[1.06]' : ''
        } ${carrier.isStealth ? 'stealth-glow' : ''} ${
          justPromoted && carrier.isStealth ? 'hero-promote-anim' : ''
        }`}
        style={{
          filter: carrier.isStealth
            ? undefined
            : 'drop-shadow(0 3px 4px rgba(0, 0, 0, 0.52))',
        }}
      >
        <UnitGlyph type={carrier.type} side={carrier.side} isStealth={carrier.isStealth} />
      </div>

      {/* Cargo unit clearly offset up-right for instant dual-unit recognition */}
      {cargo && (
        <div
          className={`absolute w-[60%] h-[60%] translate-x-[15%] -translate-y-[15%] transition-transform duration-150 ${
            cargoHighlighted ? 'scale-[1.14] -translate-y-[20%]' : 'scale-100'
          } ${cargo.isStealth ? 'stealth-glow' : ''} ${
            justPromoted && cargo.isStealth ? 'hero-promote-anim' : ''
          }`}
          style={{
            filter: cargo.isStealth
              ? undefined
              : 'drop-shadow(0 4px 6px rgba(0, 0, 0, 0.8))',
          }}
        >
          <UnitGlyph type={cargo.type} side={cargo.side} isStealth={cargo.isStealth} />
        </div>
      )}

      {/* Clear Stack badge: x2 count + mini cargo icon */}
      {cargo && (
        <span
          className={`absolute top-0.5 right-0.5 flex items-center gap-0.5 font-mono text-[9px] font-bold leading-none px-1 py-0.5 rounded-sm ${
            carrier.type === 'warship'
              ? 'bg-sky-950/95 text-sky-200 border border-sky-400/70'
              : 'bg-amber-950/95 text-amber-200 border border-amber-400/80'
          }`}
        >
          <span>×2</span>
          <span className="w-2.5 h-2.5 inline-block">
            <UnitGlyph type={cargo.type} side={cargo.side} isStealth={cargo.isStealth} />
          </span>
        </span>
      )}

      {!cargo && isStunned && (
        <span className="absolute bottom-0.5 inset-x-0 text-center font-mono text-[8px] font-bold tracking-wider bg-amber-950/95 text-amber-300 border-t border-amber-500/60">
          MẤT LƯỢT
        </span>
      )}

      {!cargo && !isStunned && carrier.isStealth && (
        <span className="absolute bottom-0.5 inset-x-0 text-center font-mono text-[8px] font-semibold tracking-wider text-cyan-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          STEALTH
        </span>
      )}

      {!cargo && !isStunned && carrier.isHero && !carrier.isStealth && (
        <span
          className="absolute bottom-0.5 right-0.5 font-mono text-[9px] font-bold leading-none px-1 py-0.5 rounded-sm bg-amber-400 text-slate-950 shadow"
          title="Quân Anh Hùng (+1 tầm & đi chéo 45°)"
        >
          ★
        </span>
      )}
    </div>
  );
};
