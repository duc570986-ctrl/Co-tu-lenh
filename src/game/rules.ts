import {
  AttackOption,
  BOARD_COLS,
  BOARD_ROWS,
  COL_LABELS,
  Coord,
  MoveOption,
  RIVER_ROW,
  SEA_COL,
  Side,
  Structure,
  StructureType,
  TerrainType,
  TutorialStep,
  Unit,
} from './types';

export function getTerrain(col: number, row: number): TerrainType {
  if (col === SEA_COL) return 'sea';
  if (row === RIVER_ROW) return 'river';
  return 'land';
}

export function isInBounds(col: number, row: number): boolean {
  return col >= 0 && col < BOARD_COLS && row >= 0 && row < BOARD_ROWS;
}

export function coordKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function formatCoord(col: number, row: number): string {
  return `${COL_LABELS[col] ?? '?'}${BOARD_ROWS - row}`;
}

function makeUnit(
  id: string,
  side: Side,
  type: Unit['type'],
  col: number,
  row: number,
  carriedBy: string | null = null
): Unit {
  return {
    id,
    side,
    type,
    col,
    row,
    carriedBy,
    isStealth: false,
    isHero: false,
    moveLeft: 1,
    attackLeft: 1,
    stunnedTurns: 0,
  };
}

export function refreshUnitsForSide(units: Unit[], side: Side): Unit[] {
  return units.map((u) => {
    if (u.side !== side) return u;
    if (u.stunnedTurns > 0) {
      return {
        ...u,
        moveLeft: 0,
        attackLeft: 0,
        stunnedTurns: Math.max(0, u.stunnedTurns - 1),
      };
    }
    return {
      ...u,
      moveLeft: 1,
      attackLeft: 1,
    };
  });
}

/**
 * Deterministic 3-Turn Tutorial Puzzle on Grid 7x8 (y=3 DEEP_WATER, x=6 SEA):
 * - Turn 1: Engineer (3,5) STACK Artillery (3,4) -> cross y=3 -> North bank (3,2).
 * - Turn 2: UNSTACK (0 AP) -> Artillery (3,2) fires range [2..4] East -> hits Enemy AA (5,2) -> NFZ clears!
 * - Turn 3: Jet launches from Warship (6,4) -> flies through cleared corridor to Check Enemy Commander (2,0) -> Stealth!
 */
export function createTutorialUnits(): Unit[] {
  return [
    makeUnit('p-cmd', 'player', 'commander', 0, 7), // A1
    makeUnit('p-eng', 'player', 'engineer', 3, 5),  // D3
    makeUnit('p-art', 'player', 'artillery', 3, 4), // D4 (South bank of y=3 river)
    makeUnit('p-ship', 'player', 'warship', 6, 4),  // G4 (SEA, outside AA NFZ)
    makeUnit('p-jet', 'player', 'jet', 6, 4, 'p-ship'),
    makeUnit('e-cmd', 'enemy', 'commander', 2, 0),  // C8
    makeUnit('e-aa', 'enemy', 'anti_air', 5, 2),    // F6 (Chebyshev r=1 locks E7..G5)
  ];
}

/**
 * Fair Skirmish Setup on Grid 7x8:
 * Enemy occupies rows 0..1 (back row 0, front row 1); Player occupies rows 6..7.
 * Distance between Artillery rows (7 - 0 = 7) and even front lines (6 - 1 = 5)
 * strictly exceeds Artillery max range (4) and Jet max range (4), preventing Turn 1 snipes.
 */
export function createSkirmishUnits(): Unit[] {
  return [
    // Player (South)
    makeUnit('p-cmd', 'player', 'commander', 3, 7),
    makeUnit('p-art-1', 'player', 'artillery', 1, 7),
    makeUnit('p-art-2', 'player', 'artillery', 4, 7),
    makeUnit('p-aa-1', 'player', 'anti_air', 2, 7),
    makeUnit('p-aa-2', 'player', 'anti_air', 5, 6),
    makeUnit('p-eng-1', 'player', 'engineer', 2, 6),
    makeUnit('p-eng-2', 'player', 'engineer', 4, 6),
    makeUnit('p-ship', 'player', 'warship', 6, 7),
    makeUnit('p-jet', 'player', 'jet', 6, 7, 'p-ship'),

    // Enemy (North)
    makeUnit('e-cmd', 'enemy', 'commander', 3, 0),
    makeUnit('e-art-1', 'enemy', 'artillery', 1, 0),
    makeUnit('e-art-2', 'enemy', 'artillery', 4, 0),
    makeUnit('e-aa-1', 'enemy', 'anti_air', 2, 0),
    makeUnit('e-aa-2', 'enemy', 'anti_air', 5, 1),
    makeUnit('e-eng-1', 'enemy', 'engineer', 2, 1),
    makeUnit('e-eng-2', 'enemy', 'engineer', 4, 1),
    makeUnit('e-ship', 'enemy', 'warship', 6, 0),
    makeUnit('e-jet', 'enemy', 'jet', 6, 0, 'e-ship'),
  ];
}

export function getCargo(units: Unit[], carrierId: string): Unit | undefined {
  return units.find((u) => u.carriedBy === carrierId);
}

export function getUnitAt(units: Unit[], col: number, row: number): Unit | undefined {
  return units.find((u) => u.carriedBy === null && u.col === col && u.row === row);
}

export function getStructureAt(
  structures: Structure[],
  col: number,
  row: number
): Structure | undefined {
  return structures.find((s) => s.col === col && s.row === row);
}

export function hasWallAt(structures: Structure[], col: number, row: number): boolean {
  return structures.some((s) => s.type === 'wall' && s.col === col && s.row === row);
}

export function hasBridgeAt(structures: Structure[], col: number, row: number): boolean {
  return structures.some((s) => s.type === 'bridge' && s.col === col && s.row === row);
}

/**
 * Returns valid tiles where `engineer` can construct or repair the given `structureType`:
 * - trench: engineer's own tile or adjacent Land tile (no wall there)
 * - wall: adjacent empty Land tile (no unit, or repair existing friendly wall)
 * - bridge: adjacent DEEP_WATER tile (no enemy wall, or repair existing friendly bridge)
 */
export function getBuildCoords(
  units: Unit[],
  structures: Structure[],
  engineer: Unit,
  structureType: StructureType
): Coord[] {
  if (engineer.type !== 'engineer' || engineer.carriedBy !== null) return [];
  const ortho: Coord[] = [
    { col: 1, row: 0 },
    { col: -1, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: -1 },
  ];
  const results: Coord[] = [];

  if (structureType === 'trench') {
    const candidates = [
      { col: engineer.col, row: engineer.row },
      ...ortho.map((d) => ({ col: engineer.col + d.col, row: engineer.row + d.row })),
    ];
    for (const c of candidates) {
      if (!isInBounds(c.col, c.row) || getTerrain(c.col, c.row) !== 'land') continue;
      const existing = getStructureAt(structures, c.col, c.row);
      if (existing) {
        if (existing.type === 'trench' && existing.side === engineer.side && existing.hp < existing.maxHp) {
          results.push(c);
        }
        continue;
      }
      const occ = getUnitAt(units, c.col, c.row);
      if (occ && occ.side !== engineer.side) continue;
      results.push(c);
    }
  } else if (structureType === 'wall') {
    for (const d of ortho) {
      const nc = engineer.col + d.col;
      const nr = engineer.row + d.row;
      if (!isInBounds(nc, nr) || getTerrain(nc, nr) !== 'land') continue;
      const existing = getStructureAt(structures, nc, nr);
      if (existing) {
        if (existing.type === 'wall' && existing.side === engineer.side && existing.hp < existing.maxHp) {
          results.push({ col: nc, row: nr });
        }
        continue;
      }
      if (!getUnitAt(units, nc, nr)) {
        results.push({ col: nc, row: nr });
      }
    }
  } else if (structureType === 'bridge') {
    for (const d of ortho) {
      const nc = engineer.col + d.col;
      const nr = engineer.row + d.row;
      if (!isInBounds(nc, nr) || getTerrain(nc, nr) !== 'river') continue;
      const existing = getStructureAt(structures, nc, nr);
      if (existing) {
        if (existing.type === 'bridge' && existing.side === engineer.side && existing.hp < existing.maxHp) {
          results.push({ col: nc, row: nr });
        }
        continue;
      }
      results.push({ col: nc, row: nr });
    }
  }

  return results;
}

export function canEngineerCarry(cargoType: Unit['type']): boolean {
  return cargoType === 'artillery' || cargoType === 'anti_air' || cargoType === 'commander';
}

/** Chebyshev distance between two cells */
export function chebyshevDist(a: Coord, b: Coord): number {
  return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
}

/**
 * Computes active NoFlyZone mask (Chebyshev radius = 1: all 8 surrounding cells + center)
 * generated by every active (uncarried) Anti-Air unit of `defendingSide`.
 */
export function getNoFlyZones(units: Unit[], defendingSide: Side): Set<string> {
  const zones = new Set<string>();
  for (const unit of units) {
    if (unit.side === defendingSide && unit.type === 'anti_air' && unit.carriedBy === null) {
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          const nc = unit.col + dc;
          const nr = unit.row + dr;
          if (isInBounds(nc, nr)) {
            zones.add(coordKey(nc, nr));
          }
        }
      }
    }
  }
  return zones;
}

export function getNfzSources(units: Unit[], defendingSide: Side): Unit[] {
  return units.filter(
    (u) => u.side === defendingSide && u.type === 'anti_air' && u.carriedBy === null
  );
}

export function getAaCoverageCoords(unit: Unit): Coord[] {
  if (unit.type !== 'anti_air' || unit.carriedBy !== null) return [];
  const coords: Coord[] = [];
  for (let dc = -1; dc <= 1; dc++) {
    for (let dr = -1; dr <= 1; dr++) {
      const nc = unit.col + dc;
      const nr = unit.row + dr;
      if (isInBounds(nc, nr)) {
        coords.push({ col: nc, row: nr });
      }
    }
  }
  return coords;
}

/**
 * Supercover Grid Raycast (Amanatides & Woo / Bresenham supercover):
 * Returns every grid cell touched by the line segment from `from` to `to`,
 * excluding `from` itself and including `to`.
 */
export function supercoverLine(from: Coord, to: Coord): Coord[] {
  const dx = to.col - from.col;
  const dy = to.row - from.row;
  const nx = Math.abs(dx);
  const ny = Math.abs(dy);
  const signX = dx > 0 ? 1 : -1;
  const signY = dy > 0 ? 1 : -1;

  const p: Coord = { col: from.col, row: from.row };
  const points: Coord[] = [];

  for (let ix = 0, iy = 0; ix < nx || iy < ny; ) {
    const decision = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx;
    if (decision === 0) {
      // Diagonal corner crossing: supercover checks both adjacent cells + diagonal step
      const sideA = { col: p.col + signX, row: p.row };
      const sideB = { col: p.col, row: p.row + signY };
      if (isInBounds(sideA.col, sideA.row)) points.push(sideA);
      if (isInBounds(sideB.col, sideB.row)) points.push(sideB);
      p.col += signX;
      p.row += signY;
      ix++;
      iy++;
      points.push({ col: p.col, row: p.row });
    } else if (decision < 0) {
      p.col += signX;
      ix++;
      points.push({ col: p.col, row: p.row });
    } else {
      p.row += signY;
      iy++;
      points.push({ col: p.col, row: p.row });
    }
  }

  return points;
}

export function buildLinePath(from: Coord, to: Coord): Coord[] {
  return supercoverLine(from, to);
}

export function getNfzHitsOnPath(path: Coord[], nfz: Set<string>): Coord[] {
  const seen = new Set<string>();
  const hits: Coord[] = [];
  for (const c of path) {
    const k = coordKey(c.col, c.row);
    if (nfz.has(k) && !seen.has(k)) {
      seen.add(k);
      hits.push(c);
    }
  }
  return hits;
}

export function pathIntersectsNfz(path: Coord[], nfz: Set<string>): boolean {
  return path.some((c) => nfz.has(coordKey(c.col, c.row)));
}

export function firstNfzHit(path: Coord[], nfz: Set<string>): Coord | null {
  for (const c of path) {
    if (nfz.has(coordKey(c.col, c.row))) {
      return c;
    }
  }
  return null;
}

/**
 * Counts how many low obstacles (units OR fortified walls) sit strictly
 * between `from` and `to` along an orthogonal line.
 * Artillery may shoot over AT MOST 1 low obstacle!
 */
export function countIntermediateObstacles(
  units: Unit[],
  from: Coord,
  to: Coord,
  structures: Structure[] = []
): number {
  const dc = Math.sign(to.col - from.col);
  const dr = Math.sign(to.row - from.row);
  const steps = Math.max(Math.abs(to.col - from.col), Math.abs(to.row - from.row));
  let count = 0;
  for (let i = 1; i < steps; i++) {
    const nc = from.col + dc * i;
    const nr = from.row + dr * i;
    if (getUnitAt(units, nc, nr) || hasWallAt(structures, nc, nr)) {
      count++;
    }
  }
  return count;
}

/**
 * Returns ALL tiles within a unit's weapon / attack range from its current position
 * (including empty tiles) for interactive range simulation.
 */
export function getAttackRangeCoords(
  units: Unit[],
  unit: Unit,
  structures: Structure[] = []
): Coord[] {
  if (unit.type === 'anti_air') {
    return getAaCoverageCoords(unit);
  }
  if (unit.carriedBy !== null && unit.type !== 'jet') {
    return [];
  }
  const enemySide: Side = unit.side === 'player' ? 'enemy' : 'player';
  const enemyNfz = getNoFlyZones(units, enemySide);
  const ortho: Coord[] = [
    { col: 1, row: 0 },
    { col: -1, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: -1 },
  ];
  const allDirs: Coord[] = [
    ...ortho,
    { col: 1, row: 1 },
    { col: 1, row: -1 },
    { col: -1, row: 1 },
    { col: -1, row: -1 },
  ];
  const coords: Coord[] = [];
  const from = { col: unit.col, row: unit.row };

  const dirs = unit.isHero ? allDirs : ortho;
  const heroBonus = unit.isHero ? 1 : 0;

  if (unit.type === 'commander') {
    const maxDist = 1 + heroBonus;
    for (const d of dirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr) || getTerrain(nc, nr) === 'sea') break;
        if (getTerrain(nc, nr) === 'land' || hasBridgeAt(structures, nc, nr)) {
          coords.push({ col: nc, row: nr });
        } else {
          break;
        }
      }
    }
  } else if (unit.type === 'engineer') {
    const maxDist = 1 + heroBonus;
    for (const d of dirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr) || getTerrain(nc, nr) === 'sea') break;
        coords.push({ col: nc, row: nr });
      }
    }
  } else if (unit.type === 'artillery') {
    // Range 2-4 (Hero: 2-5 + diagonal 45 deg), fires over at most 1 low obstacle (unit or wall)
    const maxDist = 4 + heroBonus;
    for (const d of dirs) {
      for (let dist = 2; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr)) break;
        if (countIntermediateObstacles(units, from, { col: nc, row: nr }, structures) <= 1) {
          coords.push({ col: nc, row: nr });
        }
      }
    }
  } else if (unit.type === 'warship') {
    // Range 1-3 (Hero: 1-4 + diagonal 45 deg)
    const maxDist = 3 + heroBonus;
    for (const d of dirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr)) break;
        coords.push({ col: nc, row: nr });
      }
    }
  } else if (unit.type === 'jet') {
    const maxDist = 4 + heroBonus;
    for (const d of allDirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr)) break;
        const path = supercoverLine(from, { col: nc, row: nr });
        if (!unit.isStealth && pathIntersectsNfz(path, enemyNfz)) break;
        coords.push({ col: nc, row: nr });
      }
    }
  }

  return coords;
}

export function getThreatenedCoords(units: Unit[], unit: Unit): Coord[] {
  if (unit.type === 'anti_air') return [];
  return getAttackRangeCoords(units, unit);
}

export function isCommanderInCheck(units: Unit[], defendingSide: Side): boolean {
  const commander = units.find((u) => u.side === defendingSide && u.type === 'commander');
  if (!commander) return false;

  const attackingSide: Side = defendingSide === 'player' ? 'enemy' : 'player';
  for (const unit of units) {
    if (unit.side !== attackingSide) continue;
    if (unit.carriedBy !== null) continue;
    const threats = getThreatenedCoords(units, unit);
    if (threats.some((t) => t.col === commander.col && t.row === commander.row)) {
      return true;
    }
  }
  return false;
}

export function getThreatMapForSide(
  units: Unit[],
  defendingSide: Side
): Map<string, Unit[]> {
  const map = new Map<string, Unit[]>();
  const attackingSide: Side = defendingSide === 'player' ? 'enemy' : 'player';
  const attackers = units.filter(
    (u) => u.side === attackingSide && u.carriedBy === null
  );
  const defenders = units.filter(
    (u) => u.side === defendingSide && u.carriedBy === null
  );

  for (const atk of attackers) {
    const coords = getThreatenedCoords(units, atk);
    for (const def of defenders) {
      if (coords.some((c) => c.col === def.col && c.row === def.row)) {
        const list = map.get(def.id) ?? [];
        list.push(atk);
        map.set(def.id, list);
      }
    }
  }
  return map;
}

export function getAttackersOfSimulatedTile(
  units: Unit[],
  unit: Unit,
  toCol: number,
  toRow: number
): Unit[] {
  const enemySide: Side = unit.side === 'player' ? 'enemy' : 'player';
  const simulated = units
    .filter((u) => !(u.carriedBy === null && u.col === toCol && u.row === toRow && u.side === enemySide))
    .map((u) =>
      u.id === unit.id ? { ...u, col: toCol, row: toRow, carriedBy: null } : u
    );
  const enemies = simulated.filter(
    (u) => u.side === enemySide && u.carriedBy === null
  );
  const hits: Unit[] = [];
  for (const e of enemies) {
    const coords = getThreatenedCoords(simulated, e);
    if (coords.some((c) => c.col === toCol && c.row === toRow)) {
      hits.push(e);
    }
  }
  return hits;
}

export function simulateMoveChecksEnemy(
  units: Unit[],
  unit: Unit,
  toCol: number,
  toRow: number
): boolean {
  const enemySide: Side = unit.side === 'player' ? 'enemy' : 'player';
  const enemyCmd = units.find((u) => u.side === enemySide && u.type === 'commander');
  if (!enemyCmd) return false;
  if (enemyCmd.col === toCol && enemyCmd.row === toRow) return true;

  const simulated = units
    .filter((u) => !(u.carriedBy === null && u.col === toCol && u.row === toRow && u.side === enemySide))
    .map((u) => {
      if (u.id === unit.id) {
        return { ...u, col: toCol, row: toRow, carriedBy: null };
      }
      if (u.carriedBy === unit.id) {
        return { ...u, col: toCol, row: toRow };
      }
      return u;
    });

  const movedUnit = simulated.find((u) => u.id === unit.id);
  if (!movedUnit) return false;

  const threats = getThreatenedCoords(simulated, movedUnit);
  return threats.some((t) => t.col === enemyCmd.col && t.row === enemyCmd.row);
}

export function getMoveOptions(
  units: Unit[],
  unit: Unit,
  structures: Structure[] = []
): MoveOption[] {
  const options: MoveOption[] = [];
  const enemySide: Side = unit.side === 'player' ? 'enemy' : 'player';
  const enemyNfz = getNoFlyZones(units, enemySide);
  const cargo = getCargo(units, unit.id);

  if (unit.carriedBy !== null && unit.type !== 'jet') {
    return options;
  }

  const ortho: Coord[] = [
    { col: 1, row: 0 },
    { col: -1, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: -1 },
  ];

  const allDirs: Coord[] = [
    ...ortho,
    { col: 1, row: 1 },
    { col: 1, row: -1 },
    { col: -1, row: 1 },
    { col: -1, row: -1 },
  ];

  const from: Coord = { col: unit.col, row: unit.row };

  const heroBonus = unit.isHero ? 1 : 0;
  const moveDirs = unit.isHero ? allDirs : ortho;

  if (unit.type === 'commander') {
    // Commander: 1 tile (Hero: 2 tiles + diagonal 45 deg)
    const maxDist = 1 + heroBonus;
    for (const d of moveDirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr)) break;
        const t = getTerrain(nc, nr);
        if (t === 'sea' || (t === 'river' && !hasBridgeAt(structures, nc, nr))) break;
        if (hasWallAt(structures, nc, nr)) break;
        const occupant = getUnitAt(units, nc, nr);
        const path = supercoverLine(from, { col: nc, row: nr });
        if (!occupant) {
          options.push({
            col: nc,
            row: nr,
            kind: 'move',
            path,
            hitsNfz: false,
            givesCheck: simulateMoveChecksEnemy(units, unit, nc, nr),
          });
        } else {
          if (occupant.side !== unit.side) {
            options.push({
              col: nc,
              row: nr,
              kind: 'capture',
              targetUnitId: occupant.id,
              path,
              hitsNfz: false,
              givesCheck: simulateMoveChecksEnemy(units, unit, nc, nr),
            });
          } else if (
            dist === 1 &&
            occupant.type === 'engineer' &&
            !getCargo(units, occupant.id)
          ) {
            options.push({
              col: nc,
              row: nr,
              kind: 'stack',
              targetUnitId: occupant.id,
              path,
              hitsNfz: false,
              givesCheck: false,
            });
          }
          break;
        }
      }
    }
  } else if (unit.type === 'engineer') {
    // Engineer: 1-2 tiles (Hero: 1-3 + diagonal 45 deg), crosses DEEP_WATER
    const maxDist = 2 + heroBonus;
    for (const d of moveDirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr) || getTerrain(nc, nr) === 'sea') break;
        if (hasWallAt(structures, nc, nr)) break;
        const occupant = getUnitAt(units, nc, nr);
        const path = supercoverLine(from, { col: nc, row: nr });
        if (!occupant) {
          options.push({
            col: nc,
            row: nr,
            kind: 'move',
            path,
            hitsNfz: false,
            givesCheck: simulateMoveChecksEnemy(units, unit, nc, nr),
          });
        } else {
          if (occupant.side !== unit.side && dist <= 1 + heroBonus) {
            options.push({
              col: nc,
              row: nr,
              kind: 'capture',
              targetUnitId: occupant.id,
              path,
              hitsNfz: false,
              givesCheck: simulateMoveChecksEnemy(units, unit, nc, nr),
            });
          } else if (
            occupant.side === unit.side &&
            !cargo &&
            canEngineerCarry(occupant.type) &&
            !getCargo(units, occupant.id)
          ) {
            options.push({
              col: nc,
              row: nr,
              kind: 'stack',
              targetUnitId: occupant.id,
              path,
              hitsNfz: false,
              givesCheck: false,
            });
          }
          break;
        }
      }
    }
  } else if (unit.type === 'artillery' || unit.type === 'anti_air') {
    const maxDist = 1 + heroBonus;
    for (const d of moveDirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr)) break;
        const t = getTerrain(nc, nr);
        if (t === 'sea' || (t === 'river' && !hasBridgeAt(structures, nc, nr))) break;
        if (hasWallAt(structures, nc, nr)) break;
        const occupant = getUnitAt(units, nc, nr);
        const path = supercoverLine(from, { col: nc, row: nr });
        if (!occupant) {
          options.push({
            col: nc,
            row: nr,
            kind: 'move',
            path,
            hitsNfz: false,
            givesCheck: simulateMoveChecksEnemy(units, unit, nc, nr),
          });
        } else {
          if (
            occupant.side === unit.side &&
            occupant.type === 'engineer' &&
            !getCargo(units, occupant.id)
          ) {
            options.push({
              col: nc,
              row: nr,
              kind: 'stack',
              targetUnitId: occupant.id,
              path,
              hitsNfz: false,
              givesCheck: false,
            });
          }
          break;
        }
      }
    }
  } else if (unit.type === 'warship') {
    // Warship stays strictly in SEA (col 6), max 2 tiles (Hero: 3 tiles)
    const maxDist = 2 + heroBonus;
    for (const dr of [-1, 1]) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = SEA_COL;
        const nr = unit.row + dr * dist;
        if (!isInBounds(nc, nr)) break;
        const occupant = getUnitAt(units, nc, nr);
        const path = supercoverLine(from, { col: nc, row: nr });
        if (!occupant) {
          options.push({
            col: nc,
            row: nr,
            kind: 'move',
            path,
            hitsNfz: false,
            givesCheck: false,
          });
        } else {
          if (occupant.side !== unit.side) {
            options.push({
              col: nc,
              row: nr,
              kind: 'capture',
              targetUnitId: occupant.id,
              path,
              hitsNfz: false,
              givesCheck: false,
            });
          }
          break;
        }
      }
    }
  } else if (unit.type === 'jet') {
    // Jet: 8 directions up to 4 tiles (Stealth Hero: 5 tiles), Supercover raycast NFZ check
    const maxDist = 4 + heroBonus;
    for (const d of allDirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr)) break;

        const path = supercoverLine(from, { col: nc, row: nr });
        const nfzHit = !unit.isStealth ? firstNfzHit(path, enemyNfz) : null;
        const hitsNfz = Boolean(nfzHit);
        const occupant = getUnitAt(units, nc, nr);

        if (!occupant) {
          options.push({
            col: nc,
            row: nr,
            kind: 'move',
            path,
            hitsNfz,
            nfzHitCoord: nfzHit ?? undefined,
            givesCheck: !hitsNfz && simulateMoveChecksEnemy(units, unit, nc, nr),
          });
        } else if (occupant.side !== unit.side) {
          options.push({
            col: nc,
            row: nr,
            kind: 'capture',
            targetUnitId: occupant.id,
            path,
            hitsNfz,
            nfzHitCoord: nfzHit ?? undefined,
            givesCheck: !hitsNfz && simulateMoveChecksEnemy(units, unit, nc, nr),
          });
        } else if (
          occupant.side === unit.side &&
          occupant.type === 'warship' &&
          !getCargo(units, occupant.id)
        ) {
          options.push({
            col: nc,
            row: nr,
            kind: 'dock',
            targetUnitId: occupant.id,
            path,
            hitsNfz,
            nfzHitCoord: nfzHit ?? undefined,
            givesCheck: false,
          });
        }
      }
    }
  }

  return options;
}

export function getAttackOptions(
  units: Unit[],
  unit: Unit,
  structures: Structure[] = []
): AttackOption[] {
  const attacks: AttackOption[] = [];
  if (unit.carriedBy !== null) return attacks;

  const ortho: Coord[] = [
    { col: 1, row: 0 },
    { col: -1, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: -1 },
  ];
  const allDirs: Coord[] = [
    ...ortho,
    { col: 1, row: 1 },
    { col: 1, row: -1 },
    { col: -1, row: 1 },
    { col: -1, row: -1 },
  ];
  const atkDirs = unit.isHero ? allDirs : ortho;
  const heroBonus = unit.isHero ? 1 : 0;
  const from = { col: unit.col, row: unit.row };

  if (unit.type === 'artillery') {
    // Ranged attack distance [2..4] (Hero: [2..5] + diagonal 45 deg), shoots over at most 1 low obstacle
    const maxDist = 4 + heroBonus;
    for (const d of atkDirs) {
      for (let dist = 2; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr)) break;
        if (countIntermediateObstacles(units, from, { col: nc, row: nr }, structures) > 1) break;
        const occupant = getUnitAt(units, nc, nr);
        const struct = getStructureAt(structures, nc, nr);
        if (occupant && occupant.side !== unit.side) {
          attacks.push({
            col: nc,
            row: nr,
            targetUnitId: occupant.id,
            targetStructureId: struct?.side !== unit.side ? struct?.id : undefined,
            kind: 'ranged',
          });
        } else if (struct && struct.side !== unit.side && (struct.type === 'wall' || struct.type === 'bridge')) {
          attacks.push({
            col: nc,
            row: nr,
            targetStructureId: struct.id,
            kind: 'ranged',
          });
        }
      }
    }
  } else if (unit.type === 'warship') {
    // Warship bombards coast/sea at range [1..3] (Hero: [1..4] + diagonal 45 deg)
    const maxDist = 3 + heroBonus;
    for (const d of atkDirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr)) break;
        const occupant = getUnitAt(units, nc, nr);
        const struct = getStructureAt(structures, nc, nr);
        if (occupant && occupant.side !== unit.side) {
          attacks.push({
            col: nc,
            row: nr,
            targetUnitId: occupant.id,
            targetStructureId: struct?.side !== unit.side ? struct?.id : undefined,
            kind: 'ranged',
          });
        } else if (struct && struct.side !== unit.side && (struct.type === 'wall' || struct.type === 'bridge')) {
          attacks.push({
            col: nc,
            row: nr,
            targetStructureId: struct.id,
            kind: 'ranged',
          });
        }
      }
    }
  } else if (unit.type === 'jet' && unit.carriedBy === null) {
    // Authentic Cờ Tư Lệnh "Bỏ bom rồi rút lui" (stand-still airstrike along unblocked 8-dir Raycast)
    const enemySide: Side = unit.side === 'player' ? 'enemy' : 'player';
    const enemyNfz = getNoFlyZones(units, enemySide);
    const maxDist = 4 + heroBonus;
    for (const d of allDirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nc = unit.col + d.col * dist;
        const nr = unit.row + d.row * dist;
        if (!isInBounds(nc, nr)) break;
        const path = supercoverLine(from, { col: nc, row: nr });
        if (!unit.isStealth && pathIntersectsNfz(path, enemyNfz)) break;
        const occupant = getUnitAt(units, nc, nr);
        const struct = getStructureAt(structures, nc, nr);
        if (occupant && occupant.side !== unit.side) {
          attacks.push({
            col: nc,
            row: nr,
            targetUnitId: occupant.id,
            targetStructureId: struct?.side !== unit.side ? struct?.id : undefined,
            kind: 'ranged',
          });
        } else if (struct && struct.side !== unit.side && (struct.type === 'wall' || struct.type === 'bridge')) {
          attacks.push({
            col: nc,
            row: nr,
            targetStructureId: struct.id,
            kind: 'ranged',
          });
        }
      }
    }
  } else if (unit.type === 'commander' || unit.type === 'engineer') {
    // Melee units can demolish adjacent enemy walls/bridges
    for (const d of atkDirs) {
      const nc = unit.col + d.col;
      const nr = unit.row + d.row;
      if (!isInBounds(nc, nr)) continue;
      const struct = getStructureAt(structures, nc, nr);
      if (struct && struct.side !== unit.side && !getUnitAt(units, nc, nr) && (struct.type === 'wall' || struct.type === 'bridge')) {
        attacks.push({
          col: nc,
          row: nr,
          targetStructureId: struct.id,
          kind: 'ranged',
        });
      }
    }
  }

  return attacks;
}

export function getUnstackCoords(
  units: Unit[],
  carrier: Unit,
  structures: Structure[] = []
): Coord[] {
  const dirs: Coord[] = [
    { col: 1, row: 0 },
    { col: -1, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: -1 },
  ];
  const results: Coord[] = [];
  for (const d of dirs) {
    const nc = carrier.col + d.col;
    const nr = carrier.row + d.row;
    if (!isInBounds(nc, nr)) continue;
    if (getTerrain(nc, nr) === 'sea') continue;
    if (hasWallAt(structures, nc, nr)) continue;
    if (getUnitAt(units, nc, nr)) continue;
    results.push({ col: nc, row: nr });
  }
  return results;
}

export function getTutorialObjective(step: TutorialStep): {
  turnLabel: string;
  title: string;
  instruction: string;
  targetHint: string;
} {
  switch (step) {
    case 'TURN1_STACK':
      return {
        turnLabel: 'Lượt 1 / 3 · Bước 1',
        title: 'Gộp quân (STACK · 1 AP)',
        instruction: 'Chọn Công binh (D3) di chuyển vào ô Pháo binh (D4), rồi bấm [STACK] để cõng Pháo binh.',
        targetHint: 'D3 → D4',
      };
    case 'TURN1_CROSS':
      return {
        turnLabel: 'Lượt 1 / 3 · Bước 2',
        title: 'Vượt DEEP_WATER (y = 3)',
        instruction: 'Di chuyển cụm quân vượt sông sâu (hàng 5) lên bờ Bắc (D6) để vào tầm bắn [2..4].',
        targetHint: 'D4 → D6',
      };
    case 'TURN2_UNSTACK':
      return {
        turnLabel: 'Lượt 2 / 3 · Bước 1',
        title: 'Tách quân (UNSTACK · 0 AP)',
        instruction: 'Chọn cụm quân tại D6 và bấm [UNSTACK] (tốn 0 AP), chọn ô trống để Công binh tách ra.',
        targetHint: 'D6 · UNSTACK',
      };
    case 'TURN2_FIRE':
      return {
        turnLabel: 'Lượt 2 / 3 · Bước 2',
        title: 'Phá Pháo cao xạ (tầm 2–4)',
        instruction: 'Pháo cao xạ địch (F6) cách đúng 2 ô! Dùng Pháo binh (D6) bắn thẳng để giải phóng NoFlyZone.',
        targetHint: 'D6 ⌖ F6',
      };
    case 'TURN3_SORTIE':
      return {
        turnLabel: 'Lượt 3 / 3 · Quyết định',
        title: 'Xuất kích & Hóa Stealth',
        instruction: 'Hành lang bay đã mở! Chọn Máy bay trên Tàu chiến (G4), bay tới G8, D7 hoặc C8 để chiếu Tư lệnh.',
        targetHint: 'G4 → G8 / D7 / C8',
      };
    case 'COMPLETE':
      return {
        turnLabel: 'Hoàn tất kịch bản',
        title: 'Chiến thắng!',
        instruction: 'Chế độ Skirmish đầy đủ quân số trên lưới 7×8 đã được mở khóa.',
        targetHint: 'VICTORY',
      };
  }
}
