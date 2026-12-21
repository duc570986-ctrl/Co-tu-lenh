import React, { useMemo } from 'react';
import { Crosshair, AlertTriangle, Waves, Anchor, ShieldAlert, Layers, ArrowDownFromLine, Plane, Hammer } from 'lucide-react';
import {
  AttackOption,
  BOARD_COLS,
  BOARD_ROWS,
  COL_LABELS,
  Coord,
  MoveOption,
  PendingStack,
  RIVER_ROW,
  SEA_COL,
  Side,
  STRUCTURE_META,
  Structure,
  StructureType,
  TutorialStep,
  Unit,
  VisualEffect,
} from '../game/types';
import {
  coordKey,
  getAttackersOfSimulatedTile,
  getCargo,
  getStructureAt,
  getTerrain,
  getUnitAt,
} from '../game/rules';
import { UNIT_META } from '../game/types';
import { StackedPiece } from './UnitSprite';
import { StructureLayer } from './StructureSprite';

interface TacticalBoardProps {
  units: Unit[];
  structures: Structure[];
  activeSide: Side;
  selectedUnit: Unit | null;
  isPreviewOnly: boolean;
  moveOptions: MoveOption[];
  attackOptions: AttackOption[];
  rangeCoords: Coord[];
  aaRadarCoords: Coord[];
  threatMap: Map<string, Unit[]>;
  enemyNfz: Set<string>;
  showNfzOverlay: boolean;
  hoveredTile: Coord | null;
  pendingStack: PendingStack | null;
  unstackMode: boolean;
  unstackCoords: Coord[];
  canOfferUnstack: boolean;
  buildMode: StructureType | null;
  buildCoords: Coord[];
  canOfferBuild: boolean;
  effects: VisualEffect[];
  shake: boolean;
  slowMo: boolean;
  tutorialStep: TutorialStep | null;
  justPromotedId: string | null;
  inCheckSide: Side | null;
  onTileClick: (col: number, row: number) => void;
  onTileHover: (coord: Coord | null) => void;
  onConfirmStack: () => void;
  onCancelStack: () => void;
  onStartUnstack: () => void;
  onSelectBuildMode: (type: StructureType | null) => void;
  onSwitchSubUnit: (unitId: string) => void;
}

export const TacticalBoard: React.FC<TacticalBoardProps> = ({
  units,
  structures,
  activeSide,
  selectedUnit,
  isPreviewOnly,
  moveOptions,
  attackOptions,
  rangeCoords,
  aaRadarCoords,
  threatMap,
  enemyNfz,
  showNfzOverlay,
  hoveredTile,
  pendingStack,
  unstackMode,
  unstackCoords,
  canOfferUnstack,
  buildMode,
  buildCoords,
  canOfferBuild,
  effects,
  shake,
  slowMo,
  tutorialStep,
  justPromotedId,
  inCheckSide,
  onTileClick,
  onTileHover,
  onConfirmStack,
  onCancelStack,
  onStartUnstack,
  onSelectBuildMode,
  onSwitchSubUnit,
}) => {
  const moveMap = useMemo(() => {
    const map = new Map<string, MoveOption>();
    for (const m of moveOptions) map.set(coordKey(m.col, m.row), m);
    return map;
  }, [moveOptions]);

  const attackMap = useMemo(() => {
    const map = new Map<string, AttackOption>();
    for (const a of attackOptions) map.set(coordKey(a.col, a.row), a);
    return map;
  }, [attackOptions]);

  const rangeSet = useMemo(() => {
    return new Set(rangeCoords.map((c) => coordKey(c.col, c.row)));
  }, [rangeCoords]);

  const aaRadarSet = useMemo(() => {
    return new Set(aaRadarCoords.map((c) => coordKey(c.col, c.row)));
  }, [aaRadarCoords]);

  const unstackSet = useMemo(() => {
    return new Set(unstackCoords.map((c) => coordKey(c.col, c.row)));
  }, [unstackCoords]);

  const buildSet = useMemo(() => {
    return new Set(buildCoords.map((c) => coordKey(c.col, c.row)));
  }, [buildCoords]);

  // Trajectory preview for selected Jet or Artillery hovering a valid tile
  const hoveredMove =
    hoveredTile && selectedUnit
      ? moveMap.get(coordKey(hoveredTile.col, hoveredTile.row))
      : undefined;

  const hoveredAttack =
    hoveredTile && selectedUnit
      ? attackMap.get(coordKey(hoveredTile.col, hoveredTile.row))
      : undefined;

  // Detect if hovering a valid move tile walks into enemy attack range
  const hoveredMoveAttackers = useMemo(() => {
    if (!selectedUnit || isPreviewOnly || !hoveredMove || hoveredMove.hitsNfz) {
      return [];
    }
    return getAttackersOfSimulatedTile(
      units,
      selectedUnit,
      hoveredMove.col,
      hoveredMove.row
    );
  }, [selectedUnit, isPreviewOnly, hoveredMove, units]);

  // Active threat sightlines: show red arrows from attackers whenever a threatened unit is hovered or selected
  const activeThreatSightlines = useMemo(() => {
    const lines: { from: Unit; to: Coord; key: string }[] = [];
    // If hovering a risky destination tile, show who would shoot that tile
    if (hoveredMove && hoveredMoveAttackers.length > 0) {
      for (const atk of hoveredMoveAttackers) {
        lines.push({
          from: atk,
          to: { col: hoveredMove.col, row: hoveredMove.row },
          key: `sim-${atk.id}-${hoveredMove.col}-${hoveredMove.row}`,
        });
      }
      return lines;
    }
    // Check hovered unit first, else selected unit
    const focusUnit =
      (hoveredTile ? getUnitAt(units, hoveredTile.col, hoveredTile.row) : undefined) ??
      selectedUnit;
    if (focusUnit && threatMap.has(focusUnit.id)) {
      const attackers = threatMap.get(focusUnit.id) ?? [];
      for (const atk of attackers) {
        lines.push({
          from: atk,
          to: { col: focusUnit.col, row: focusUnit.row },
          key: `cur-${atk.id}-${focusUnit.id}`,
        });
      }
    }
    return lines;
  }, [hoveredMove, hoveredMoveAttackers, hoveredTile, units, selectedUnit, threatMap]);

  // Compute exact Supercover NFZ cells touched by the currently hovered Jet trajectory (Layer 2)
  const hoveredNfzHitKeys = useMemo(() => {
    const set = new Set<string>();
    if (!selectedUnit || selectedUnit.type !== 'jet' || !hoveredMove || !hoveredMove.hitsNfz) {
      return set;
    }
    for (const p of hoveredMove.path) {
      const k = coordKey(p.col, p.row);
      if (enemyNfz.has(k)) set.add(k);
    }
    return set;
  }, [selectedUnit, hoveredMove, enemyNfz]);

  // Compute recommended tutorial target cell highlights on 7x8 grid (y=3 DEEP_WATER, x=6 SEA)
  const hintCoords = useMemo(() => {
    const set = new Set<string>();
    if (!tutorialStep) return set;
    if (tutorialStep === 'TURN1_STACK') {
      if (!selectedUnit) set.add(coordKey(3, 5)); // D3 Engineer
      else if (selectedUnit.type === 'engineer') set.add(coordKey(3, 4)); // D4 Artillery
    } else if (tutorialStep === 'TURN1_CROSS') {
      if (!selectedUnit) set.add(coordKey(3, 4));
      else set.add(coordKey(3, 2)); // D6 North bank
    } else if (tutorialStep === 'TURN2_UNSTACK') {
      if (!selectedUnit) set.add(coordKey(3, 2));
      else if (unstackMode) set.add(coordKey(2, 2)); // C6
    } else if (tutorialStep === 'TURN2_FIRE') {
      if (!selectedUnit) set.add(coordKey(3, 2));
      else set.add(coordKey(5, 2)); // F6 Enemy AA
    } else if (tutorialStep === 'TURN3_SORTIE') {
      if (!selectedUnit || selectedUnit.type !== 'jet') set.add(coordKey(6, 4)); // G4 Ship+Jet
      else {
        set.add(coordKey(6, 0)); // G8 Check
        set.add(coordKey(3, 1)); // D7 Check
        set.add(coordKey(2, 0)); // C8 Capture
      }
    }
    return set;
  }, [tutorialStep, selectedUnit, unstackMode]);

  // Center coordinates in SVG viewBox (700 x 800, each cell = 100 x 100)
  const cellCenter = (c: Coord) => ({
    x: c.col * 100 + 50,
    y: c.row * 100 + 50,
  });

  // Determine if the selected carrier has a cargo unit that can be toggled
  const selectedCarrierForSwitch = useMemo(() => {
    if (!selectedUnit) return null;
    if (selectedUnit.carriedBy) {
      const parent = units.find((u) => u.id === selectedUnit.carriedBy);
      if (parent && parent.type === 'warship') return parent;
      return null;
    }
    if (selectedUnit.type === 'warship' && getCargo(units, selectedUnit.id)) {
      return selectedUnit;
    }
    return null;
  }, [selectedUnit, units]);

  const deckCargo = selectedCarrierForSwitch
    ? getCargo(units, selectedCarrierForSwitch.id)
    : undefined;

  return (
    <div className="relative flex flex-col items-center w-full max-w-[540px] mx-auto select-none">
      {/* Subtle slow-motion cinematic edge tint during Hero Promotion */}
      {slowMo && (
        <div
          className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(circle at center, transparent 35%, rgba(6, 182, 212, 0.22) 100%)',
          }}
        />
      )}

      {/* Top region legend row directly above board */}
      <div className="w-full flex items-center justify-between gap-2 px-1 mb-2 text-[11px] font-mono text-slate-400">
        <div className="flex items-center gap-3">
          <span>A–F Đất liền &amp; Sông sâu</span>
          <span aria-hidden="true">·</span>
          <span className="text-sky-300">G Biển</span>
        </div>
        {isPreviewOnly && selectedUnit ? (
          <div className="flex items-center gap-1.5 text-rose-300 font-semibold">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Mô phỏng tầm quân địch</span>
          </div>
        ) : showNfzOverlay && enemyNfz.size > 0 ? (
          <div className="flex items-center gap-1.5 text-red-400 font-semibold">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Vùng cấm bay đang bật</span>
          </div>
        ) : aaRadarCoords.length > 0 && selectedUnit ? (
          <div className="flex items-center gap-1.5 text-cyan-300 font-semibold">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Vùng phòng không 3×3</span>
          </div>
        ) : null}
      </div>

      {/* Board frame with coordinates */}
      <div
        className={`relative w-full rounded-xl bg-[#0F1823] p-2.5 sm:p-3 border border-slate-700/60 shadow-[0_24px_60px_rgba(0,0,0,0.65)] ${
          shake ? 'board-shake' : ''
        }`}
      >
        {/* Column coordinates (top) */}
        <div className="grid grid-cols-[20px_1fr] mb-1">
          <div />
          <div className="grid grid-cols-7">
            {COL_LABELS.map((label, idx) => (
              <div
                key={label}
                className={`text-center font-mono text-[11px] font-medium ${
                  idx === SEA_COL ? 'text-sky-400' : 'text-slate-500'
                }`}
              >
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* Main row label + 7x8 grid container */}
        <div className="grid grid-cols-[20px_1fr] items-stretch">
          {/* Row numbers (8 down to 1) */}
          <div className="grid grid-rows-8 pr-1">
            {Array.from({ length: BOARD_ROWS }).map((_, r) => (
              <div
                key={r}
                className={`flex items-center justify-center font-mono text-[11px] font-medium ${
                  r === RIVER_ROW ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                {BOARD_ROWS - r}
              </div>
            ))}
          </div>

          {/* Interactive 7x8 Grid */}
          <div
            className="relative grid grid-cols-7 grid-rows-8 aspect-[7/8] w-full rounded-lg overflow-hidden border border-slate-600/60"
            onMouseLeave={() => onTileHover(null)}
          >
            {Array.from({ length: BOARD_ROWS }).map((_, row) =>
              Array.from({ length: BOARD_COLS }).map((__, col) => {
                const key = coordKey(col, row);
                const terrain = getTerrain(col, row);
                const carrier = getUnitAt(units, col, row);
                const cargo = carrier ? getCargo(units, carrier.id) : undefined;
                const structure = getStructureAt(structures, col, row);
                const isBuildTarget = Boolean(buildMode && buildSet.has(key));
                const moveOpt = moveMap.get(key);
                const atkOpt = attackMap.get(key);
                const isInRange =
                  rangeSet.has(key) &&
                  !atkOpt &&
                  selectedUnit &&
                  (selectedUnit.type === 'artillery' ||
                    selectedUnit.type === 'warship' ||
                    selectedUnit.type === 'commander' ||
                    selectedUnit.type === 'engineer');
                const isSelectedAaRadar = aaRadarSet.has(key);
                const isNfz = showNfzOverlay && enemyNfz.has(key);
                const isUnstackLanding = unstackMode && unstackSet.has(key);
                const isSelectedTile = Boolean(
                  selectedUnit && selectedUnit.col === col && selectedUnit.row === row
                );
                const isHinted = hintCoords.has(key);
                const isCheckCmd =
                  carrier &&
                  carrier.type === 'commander' &&
                  carrier.side === inCheckSide;
                const unitAttackers = carrier ? threatMap.get(carrier.id) : undefined;
                const isThreatened = Boolean(unitAttackers && unitAttackers.length > 0);

                // Checkerboard shade
                const isAlt = (col + row) % 2 === 1;
                let bgClass = isAlt ? 'bg-[#25362E]' : 'bg-[#2C4036]';
                if (terrain === 'river') {
                  bgClass = isAlt ? 'bg-[#104963]' : 'bg-[#145573]';
                } else if (terrain === 'sea') {
                  bgClass = isAlt ? 'bg-[#092C40]' : 'bg-[#0D364D]';
                }

                // Determine pontoon effect active on this river tile
                const hasPontoon = effects.some(
                  (e) =>
                    e.kind === 'pontoon' &&
                    ((e.to.col === col && e.to.row === row) ||
                      (e.from?.col === col && e.from?.row === row) ||
                      (terrain === 'river' && e.from?.col === col && e.to.col === col))
                );

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onTileClick(col, row)}
                    onMouseEnter={() => onTileHover({ col, row })}
                    aria-label={`Ô ${COL_LABELS[col]}${BOARD_ROWS - row}${
                      carrier ? ` - ${carrier.side === 'player' ? 'Ta' : 'Địch'} ${carrier.type}` : ''
                    }`}
                    className={`relative flex items-center justify-center border border-slate-950/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:z-20 transition-colors duration-100 ${bgClass} ${
                      isSelectedTile
                        ? isPreviewOnly
                          ? 'ring-2 ring-inset ring-rose-400 z-10'
                          : 'ring-2 ring-inset ring-sky-300 z-10'
                        : ''
                    }`}
                  >
                    {/* Subtle animated terrain sheen */}
                    {terrain === 'river' && (
                      <div className="pointer-events-none absolute inset-0 river-texture" />
                    )}
                    {terrain === 'sea' && (
                      <div className="pointer-events-none absolute inset-0 sea-texture" />
                    )}

                    {/* Subtle terrain corner markers on borders */}
                    {terrain === 'river' && col === 0 && (
                      <Waves className="pointer-events-none absolute left-1 top-1 w-3 h-3 text-cyan-200/45" />
                    )}
                    {terrain === 'sea' && row === BOARD_ROWS - 1 && (
                      <Anchor className="pointer-events-none absolute right-1 bottom-1 w-3 h-3 text-sky-300/35" />
                    )}

                    {/* Layer 1: Clean fixed NFZ_MASK overlay + Layer 2: sharp border on hovered trajectory hit */}
                    {isNfz && (
                      <div
                        className={`pointer-events-none absolute inset-0 z-0 transition-colors duration-100 ${
                          hoveredNfzHitKeys.has(key) ? 'nfz-hit-border' : 'nfz-overlay'
                        }`}
                      />
                    )}

                    {/* Selected Anti-Air 3x3 Radar Coverage Preview (for both friendly & enemy AA) */}
                    {isSelectedAaRadar && !isNfz && (
                      <div
                        className={`pointer-events-none absolute inset-0 z-0 ${
                          isPreviewOnly
                            ? 'nfz-overlay'
                            : 'bg-cyan-500/20 border border-cyan-400/55'
                        }`}
                      />
                    )}

                    {/* Simulated Weapon / Attack Range Tile (empty squares in range!) */}
                    {isInRange && (
                      <div
                        className={`pointer-events-none absolute inset-0.5 rounded-sm border border-dashed z-10 flex items-center justify-center ${
                          isPreviewOnly
                            ? 'border-rose-400/65 bg-rose-500/10'
                            : 'border-amber-400/55 bg-amber-400/8'
                        }`}
                      >
                        {!moveOpt && (
                          <Crosshair
                            className={`w-3.5 h-3.5 ${
                              isPreviewOnly ? 'text-rose-300/45' : 'text-amber-300/40'
                            }`}
                            strokeWidth={1.6}
                          />
                        )}
                      </div>
                    )}

                    {/* Pontoon bridge & floating bubbles when crossing Deep River */}
                    {hasPontoon && terrain === 'river' && (
                      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                        <div className="w-[82%] h-full bg-amber-600/40 border-x-2 border-amber-300/80 flex flex-col justify-evenly">
                          <div className="h-[2px] bg-amber-200/70" />
                          <div className="h-[2px] bg-amber-200/70" />
                          <div className="h-[2px] bg-amber-200/70" />
                        </div>
                        <span
                          className="absolute bottom-1 left-2 w-2 h-2 rounded-full bg-cyan-200/85"
                          style={{ animation: 'bubble-rise 0.9s ease-out infinite' }}
                        />
                        <span
                          className="absolute bottom-2 right-2 w-1.5 h-1.5 rounded-full bg-white/80"
                          style={{ animation: 'bubble-rise 0.75s ease-out 0.2s infinite' }}
                        />
                      </div>
                    )}

                    {/* Tutorial Recommended Hint Ring */}
                    {isHinted && !isSelectedTile && (
                      <div className="pointer-events-none absolute inset-1 rounded-md border-2 border-dashed border-amber-300/90 z-10 target-bob" />
                    )}

                    {/* Fortification Structure Layer (Trench / Wall / Pontoon Bridge) */}
                    {structure && <StructureLayer structure={structure} />}

                    {/* Build Target Highlight when Engineer is constructing */}
                    {isBuildTarget && (
                      <div className="pointer-events-none absolute inset-1 rounded-md bg-emerald-400/28 border-2 border-emerald-300 z-20 flex items-center justify-center shadow-[inset_0_0_12px_rgba(52,211,153,0.45)]">
                        <Hammer className="w-5 h-5 text-emerald-100 target-bob" strokeWidth={2.2} />
                      </div>
                    )}

                    {/* Unstack landing highlights */}
                    {isUnstackLanding && (
                      <div className="pointer-events-none absolute inset-1 rounded-md bg-amber-400/25 border-2 border-amber-300 z-10 flex items-center justify-center">
                        <ArrowDownFromLine className="w-4 h-4 text-amber-200" />
                      </div>
                    )}

                    {/* Move Highlight (Blue for player, soft Rose dashed for enemy preview) */}
                    {moveOpt && moveOpt.kind === 'move' && !moveOpt.hitsNfz && (
                      <div
                        className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center ${
                          isPreviewOnly
                            ? 'bg-rose-500/16 border border-dashed border-rose-400/65'
                            : 'bg-sky-500/20 border border-sky-400/50'
                        }`}
                      >
                        <span
                          className={`rounded-full ${
                            moveOpt.givesCheck
                              ? 'w-5 h-5 border-2 border-amber-300 bg-amber-400/35'
                              : isPreviewOnly
                              ? 'w-2 h-2 bg-rose-300/85'
                              : 'w-2.5 h-2.5 bg-sky-300/90 shadow-[0_0_8px_rgba(56,189,248,0.85)]'
                          }`}
                        />
                        {moveOpt.givesCheck && (
                          <span className="absolute bottom-0.5 inset-x-0 text-center font-mono text-[8px] font-bold text-amber-200 drop-shadow">
                            CHECK
                          </span>
                        )}
                      </div>
                    )}

                    {/* Jet path hits NFZ indicator */}
                    {moveOpt && moveOpt.hitsNfz && (
                      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-red-600/22 border border-red-400/75">
                        <AlertTriangle className="w-4 h-4 text-red-200/80" />
                      </div>
                    )}

                    {/* Stack target highlight */}
                    {moveOpt && moveOpt.kind === 'stack' && (
                      <div className="pointer-events-none absolute inset-0.5 rounded-md border-2 border-amber-300 bg-amber-400/20 z-20 flex items-end justify-center pb-0.5">
                        <span className="font-mono text-[8px] font-bold text-amber-200 bg-slate-950/80 px-1 rounded-sm">
                          STACK
                        </span>
                      </div>
                    )}

                    {/* Dock Jet onto Warship */}
                    {moveOpt && moveOpt.kind === 'dock' && (
                      <div className="pointer-events-none absolute inset-0.5 rounded-md border-2 border-sky-300 bg-sky-400/20 z-20 flex items-end justify-center pb-0.5">
                        <span className="font-mono text-[8px] font-bold text-sky-200 bg-slate-950/80 px-1 rounded-sm">
                          DOCK
                        </span>
                      </div>
                    )}

                    {/* Direct capture tile (blue-to-red rim) */}
                    {moveOpt && moveOpt.kind === 'capture' && !moveOpt.hitsNfz && (
                      <div className="pointer-events-none absolute inset-0.5 rounded-md border-2 border-amber-400 bg-amber-500/25 z-20 flex items-center justify-center">
                        <Crosshair className="w-6 h-6 text-amber-200/90 target-bob" strokeWidth={2.2} />
                      </div>
                    )}

                    {/* Ranged Attack Highlight (Distinct Orange Border + Bullseye Icon) */}
                    {atkOpt && (
                      <div className="pointer-events-none absolute inset-0.5 rounded-md border-2 border-orange-400 bg-orange-500/28 z-20 flex items-center justify-center shadow-[inset_0_0_12px_rgba(249,115,22,0.5)]">
                        <Crosshair className="w-7 h-7 text-orange-200 target-bob" strokeWidth={2.4} />
                      </div>
                    )}

                    {/* Commander in Check Ring */}
                    {isCheckCmd && (
                      <div className="pointer-events-none absolute inset-0 rounded-sm border-[3px] border-red-400 bg-red-500/28 z-20 threat-pulse flex items-end justify-center pb-0.5">
                        <span className="font-mono text-[9px] font-bold tracking-wider bg-red-600 text-white px-1.5 py-0.5 rounded-sm shadow">
                          CHECK!
                        </span>
                      </div>
                    )}

                    {/* Threatened Friendly Unit Warning Ring & Corner Icon */}
                    {isThreatened && !isCheckCmd && (
                      <div className="pointer-events-none absolute inset-0 rounded-sm threat-pulse bg-red-500/14 z-10" />
                    )}

                    {isThreatened && (
                      <span
                        className="pointer-events-none absolute top-0.5 left-0.5 z-30 flex items-center justify-center w-4 h-4 rounded-sm bg-red-600 text-white shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
                        title={`Bị đe dọa bởi ${(unitAttackers ?? [])
                          .map((a) => UNIT_META[a.type].nameVi)
                          .join(', ')}`}
                      >
                        <AlertTriangle className="w-3 h-3" strokeWidth={2.4} />
                      </span>
                    )}

                    {/* Render Unit Sprite (with stacked cargo!) */}
                    {carrier && (
                      <div className="relative z-10 w-full h-full p-0.5">
                        <StackedPiece
                          carrier={carrier}
                          cargo={cargo}
                          isSelected={isSelectedTile}
                          activeSubUnitId={selectedUnit?.id ?? null}
                          justPromoted={
                            justPromotedId === carrier.id ||
                            (cargo ? justPromotedId === cargo.id : false)
                          }
                        />
                      </div>
                    )}
                  </button>
                );
              })
            )}

            {/* SVG Overlay Layer: Trajectory Preview Arrows + Artillery Shell Arc + Explosions */}
            <svg
              viewBox={`0 0 ${BOARD_COLS * 100} ${BOARD_ROWS * 100}`}
              className="pointer-events-none absolute inset-0 w-full h-full z-30"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="arrow-safe"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#38BDF8" />
                </marker>
                <marker
                  id="arrow-danger"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#EF4444" />
                </marker>
                <marker
                  id="arrow-fire"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#FB923C" />
                </marker>
                <marker
                  id="arrow-stealth"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#22D3EE" />
                </marker>
              </defs>

              {/* Red Dashed Threat Sightlines from Enemy Attackers */}
              {activeThreatSightlines.map((line) => {
                const start = cellCenter({ col: line.from.col, row: line.from.row });
                const end = cellCenter(line.to);
                const mx = (start.x + end.x) / 2;
                const my = (start.y + end.y) / 2 - (line.from.type === 'artillery' || line.from.type === 'warship' ? 42 : 0);
                return (
                  <g key={line.key}>
                    <path
                      d={`M ${start.x} ${start.y} Q ${mx} ${my} ${end.x} ${end.y}`}
                      fill="none"
                      stroke="#EF4444"
                      strokeWidth="5.5"
                      strokeDasharray="11 7"
                      strokeLinecap="round"
                      markerEnd="url(#arrow-danger)"
                      opacity="0.95"
                    />
                    <circle
                      cx={start.x}
                      cy={start.y}
                      r="11"
                      fill="none"
                      stroke="#FCA5A5"
                      strokeWidth="3.5"
                    />
                  </g>
                );
              })}

              {/* Jet / Move Trajectory Preview */}
              {selectedUnit && hoveredMove && selectedUnit.type === 'jet' && (() => {
                const start = cellCenter({ col: selectedUnit.col, row: selectedUnit.row });
                const end = cellCenter({ col: hoveredMove.col, row: hoveredMove.row });
                const isDanger = hoveredMove.hitsNfz;
                const color = isDanger
                  ? '#EF4444'
                  : selectedUnit.isStealth
                  ? '#22D3EE'
                  : '#38BDF8';
                const marker = isDanger
                  ? 'url(#arrow-danger)'
                  : selectedUnit.isStealth
                  ? 'url(#arrow-stealth)'
                  : 'url(#arrow-safe)';

                return (
                  <g>
                    <line
                      x1={start.x}
                      y1={start.y}
                      x2={end.x}
                      y2={end.y}
                      stroke={color}
                      strokeWidth="7"
                      strokeDasharray={isDanger ? '14 9' : '10 6'}
                      strokeLinecap="round"
                      markerEnd={marker}
                    />
                    <circle cx={start.x} cy={start.y} r="9" fill={color} fillOpacity="0.9" />
                    {/* Highlight each crossed NFZ cell along the path */}
                    {isDanger &&
                      hoveredMove.path
                        .filter((p) => enemyNfz.has(coordKey(p.col, p.row)))
                        .map((p) => {
                          const pt = cellCenter(p);
                          return (
                            <g key={coordKey(p.col, p.row)}>
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r="26"
                                fill="none"
                                stroke="#EF4444"
                                strokeWidth="4"
                              />
                              <line x1={pt.x - 16} y1={pt.y - 16} x2={pt.x + 16} y2={pt.y + 16} stroke="#FCA5A5" strokeWidth="4" />
                              <line x1={pt.x + 16} y1={pt.y - 16} x2={pt.x - 16} y2={pt.y + 16} stroke="#FCA5A5" strokeWidth="4" />
                            </g>
                          );
                        })}
                  </g>
                );
              })()}

              {/* Artillery / Warship Ranged Arc Preview */}
              {selectedUnit && hoveredAttack && (() => {
                const start = cellCenter({ col: selectedUnit.col, row: selectedUnit.row });
                const end = cellCenter({ col: hoveredAttack.col, row: hoveredAttack.row });
                const mx = (start.x + end.x) / 2;
                const my = (start.y + end.y) / 2 - 58;
                return (
                  <path
                    d={`M ${start.x} ${start.y} Q ${mx} ${my} ${end.x} ${end.y}`}
                    fill="none"
                    stroke="#FB923C"
                    strokeWidth="6"
                    strokeDasharray="12 8"
                    strokeLinecap="round"
                    markerEnd="url(#arrow-fire)"
                  />
                );
              })()}

              {/* Active Effects */}
              {effects.map((eff) => {
                if (eff.kind === 'shell' && eff.from) {
                  const s = cellCenter(eff.from);
                  const e = cellCenter(eff.to);
                  const mx = (s.x + e.x) / 2;
                  const my = (s.y + e.y) / 2 - 80;
                  const pathD = `M ${s.x} ${s.y} Q ${mx} ${my} ${e.x} ${e.y}`;
                  return (
                    <g key={eff.id}>
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#FDBA74"
                        strokeWidth="5"
                        strokeOpacity="0.6"
                        strokeDasharray="8 6"
                      />
                      <circle r="12" fill="#FB923C" stroke="#FEF3C7" strokeWidth="3">
                        <animateMotion dur="0.45s" repeatCount="1" fill="freeze" path={pathD} />
                      </circle>
                    </g>
                  );
                }

                if (eff.kind === 'explosion' || eff.kind === 'flak_intercept') {
                  const p = cellCenter(eff.to);
                  return (
                    <g key={eff.id}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="48"
                        fill={eff.kind === 'flak_intercept' ? '#EF4444' : '#F97316'}
                        fillOpacity="0.6"
                        style={{
                          transformOrigin: `${p.x}px ${p.y}px`,
                          animation: 'boom-ring 0.6s ease-out forwards',
                        }}
                      />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="32"
                        fill="#FEF08A"
                        fillOpacity="0.9"
                        style={{
                          transformOrigin: `${p.x}px ${p.y}px`,
                          animation: 'boom-ring 0.42s ease-out forwards',
                        }}
                      />
                    </g>
                  );
                }

                if (eff.kind === 'nfz_clear') {
                  const p = cellCenter(eff.to);
                  return (
                    <circle
                      key={eff.id}
                      cx={p.x}
                      cy={p.y}
                      r="90"
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="6"
                      style={{
                        transformOrigin: `${p.x}px ${p.y}px`,
                        animation: 'nfz-clear-wave 0.9s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                      }}
                    />
                  );
                }

                if (eff.kind === 'jet_trail' && eff.from) {
                  const s = cellCenter(eff.from);
                  const e = cellCenter(eff.to);
                  return (
                    <line
                      key={eff.id}
                      x1={s.x}
                      y1={s.y}
                      x2={e.x}
                      y2={e.y}
                      stroke="#22D3EE"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeOpacity="0.8"
                    />
                  );
                }

                if (eff.kind === 'hero_flash') {
                  const p = cellCenter(eff.to);
                  return (
                    <g key={eff.id}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="56"
                        fill="#22D3EE"
                        fillOpacity="0.45"
                        style={{
                          transformOrigin: `${p.x}px ${p.y}px`,
                          animation: 'boom-ring 0.95s ease-out forwards',
                        }}
                      />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="30"
                        fill="#E0F2FE"
                        fillOpacity="0.9"
                        style={{
                          transformOrigin: `${p.x}px ${p.y}px`,
                          animation: 'boom-ring 0.55s ease-out forwards',
                        }}
                      />
                    </g>
                  );
                }

                return null;
              })}
            </svg>

            {/* Floating DANGER: SHOT DOWN! Trajectory Warning Banner */}
            {selectedUnit && hoveredMove && selectedUnit.type === 'jet' && hoveredMove.hitsNfz && (
              <div
                className="pointer-events-none absolute z-40 px-3 py-1.5 rounded-md bg-red-950/95 border border-red-400 shadow-[0_6px_24px_rgba(239,68,68,0.55)] flex items-center gap-1.5 whitespace-nowrap"
                style={{
                  left: `${Math.min(Math.max((hoveredMove.col + 0.5) * (100 / BOARD_COLS), 26), 74)}%`,
                  top: `${Math.max((hoveredMove.row + 0.5) * (100 / BOARD_ROWS) - 9, 6)}%`,
                  transform: 'translate(-50%, -100%)',
                }}
              >
                <AlertTriangle className="w-4 h-4 text-red-300 shrink-0" />
                <span className="font-mono text-[11px] font-bold tracking-wider text-red-100">
                  DANGER: SHOT DOWN!
                </span>
              </div>
            )}

            {/* Floating Warning when moving ANY unit into enemy attack range */}
            {selectedUnit && !isPreviewOnly && hoveredMove && !hoveredMove.hitsNfz && hoveredMoveAttackers.length > 0 && (
              <div
                className="pointer-events-none absolute z-40 px-2.5 py-1 rounded-md bg-orange-950/95 border border-orange-400 shadow-[0_6px_20px_rgba(249,115,22,0.45)] flex items-center gap-1.5 whitespace-nowrap"
                style={{
                  left: `${Math.min(Math.max((hoveredMove.col + 0.5) * (100 / BOARD_COLS), 26), 74)}%`,
                  top: `${Math.max((hoveredMove.row + 0.5) * (100 / BOARD_ROWS) - 8, 6)}%`,
                  transform: 'translate(-50%, -100%)',
                }}
              >
                <AlertTriangle className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                <span className="text-[11px] font-semibold text-orange-100">
                  Bị đe dọa bởi {hoveredMoveAttackers.map((a) => UNIT_META[a.type].nameVi).join(', ')}
                </span>
              </div>
            )}

            {/* Floating [STACK] Confirmation Popup */}
            {pendingStack && (
              <div
                className="absolute z-40 flex items-center gap-1.5 p-1.5 rounded-lg bg-slate-950/95 border border-amber-400/80 shadow-[0_8px_28px_rgba(0,0,0,0.75)]"
                style={{
                  left: `${Math.min(Math.max((pendingStack.col + 0.5) * (100 / BOARD_COLS), 22), 78)}%`,
                  top: `${Math.max((pendingStack.row + 0.5) * (100 / BOARD_ROWS) - 8, 8)}%`,
                  transform: 'translate(-50%, -100%)',
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onConfirmStack();
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>STACK</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCancelStack();
                  }}
                  className="px-2 py-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            )}

            {/* Floating [UNSTACK] Popup when Engineer carrying cargo is selected */}
            {!pendingStack && canOfferUnstack && selectedUnit && selectedUnit.side === activeSide && !unstackMode && (
              <div
                className="absolute z-40"
                style={{
                  left: `${Math.min(Math.max((selectedUnit.col + 0.5) * (100 / BOARD_COLS), 20), 80)}%`,
                  top: `${Math.max((selectedUnit.row + 0.5) * (100 / BOARD_ROWS) - 8, 8)}%`,
                  transform: 'translate(-50%, -100%)',
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartUnstack();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-[11px] font-bold shadow-[0_6px_20px_rgba(0,0,0,0.65)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowDownFromLine className="w-3.5 h-3.5" />
                  <span>UNSTACK</span>
                </button>
              </div>
            )}

            {/* Floating Engineer [XÂY] Quick-Build Toolbar */}
            {!pendingStack && canOfferBuild && !canOfferUnstack && selectedUnit && selectedUnit.side === activeSide && !unstackMode && (
              <div
                className="absolute z-40 flex items-center gap-1 p-1 rounded-lg bg-slate-950/95 border border-emerald-400/75 shadow-[0_8px_24px_rgba(0,0,0,0.8)]"
                style={{
                  left: `${Math.min(Math.max((selectedUnit.col + 0.5) * (100 / BOARD_COLS), 28), 72)}%`,
                  top: `${Math.max((selectedUnit.row + 0.5) * (100 / BOARD_ROWS) - 8, 8)}%`,
                  transform: 'translate(-50%, -100%)',
                }}
              >
                {(['trench', 'wall', 'bridge'] as StructureType[]).map((st) => {
                  const active = buildMode === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectBuildMode(active ? null : st);
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-mono font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-emerald-400 text-slate-950'
                          : 'text-emerald-200 hover:bg-slate-800'
                      }`}
                    >
                      {STRUCTURE_META[st].shortVi}
                    </button>
                  );
                })}
                {buildMode && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectBuildMode(null);
                    }}
                    className="px-1.5 py-1 rounded text-[10px] font-mono text-slate-400 hover:text-white cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            )}

            {/* Deck Switcher when selecting a Warship carrying a Jet */}
            {!pendingStack && selectedCarrierForSwitch && deckCargo && selectedCarrierForSwitch.side === activeSide && (
              <div
                className="absolute z-40 flex items-center gap-1 p-1 rounded-lg bg-slate-950/95 border border-sky-400/70 shadow-[0_8px_24px_rgba(0,0,0,0.75)]"
                style={{
                  left: `${Math.min(Math.max((selectedCarrierForSwitch.col + 0.5) * (100 / BOARD_COLS), 26), 74)}%`,
                  top: `${Math.min((selectedCarrierForSwitch.row + 1) * (100 / BOARD_ROWS) + 1.5, 92)}%`,
                  transform: 'translate(-50%, 0%)',
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSwitchSubUnit(deckCargo.id);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-mono font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedUnit?.id === deckCargo.id
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-sky-200 hover:bg-slate-800'
                  }`}
                >
                  <Plane className="w-3 h-3" />
                  <span>JET</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSwitchSubUnit(selectedCarrierForSwitch.id);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-mono font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedUnit?.id === selectedCarrierForSwitch.id
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-sky-200 hover:bg-slate-800'
                  }`}
                >
                  <Anchor className="w-3 h-3" />
                  <span>SHIP</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Concise visual legend underneath board */}
      <div className="w-full flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 mt-3 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
          Di chuyển (Ta)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
          Mô phỏng (Địch)
        </span>
        <span className="flex items-center gap-1.5">
          <Crosshair className="w-3.5 h-3.5 text-orange-400" />
          Tầm bắn
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-red-500/45 border border-red-400" />
          Vùng cấm bay (3×3)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-slate-950 border border-cyan-400" />
          Stealth Jet
        </span>
      </div>
    </div>
  );
};
