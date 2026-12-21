import {
  getAttackOptions,
  getMoveOptions,
  getUnitAt,
} from './rules';
import { BOARD_ROWS, Side, Unit, UnitType } from './types';

export interface AiAction {
  kind: 'move' | 'ranged_attack';
  unitId: string;
  col: number;
  row: number;
  score: number;
}

const PIECE_VALUE: Record<UnitType, number> = {
  commander: 1000,
  jet: 180,
  artillery: 120,
  anti_air: 110,
  warship: 150,
  engineer: 85,
};

export function pickAiAction(units: Unit[], aiSide: Side): AiAction | null {
  const candidates: AiAction[] = [];
  const enemySide: Side = aiSide === 'player' ? 'enemy' : 'player';
  const myUnits = units.filter((u) => u.side === aiSide);
  const enemyCmd = units.find((u) => u.side === enemySide && u.type === 'commander');

  for (const unit of myUnits) {
    // 1. Evaluate ranged attacks (Artillery / Warship)
    const attacks = getAttackOptions(units, unit);
    for (const atk of attacks) {
      const target = getUnitAt(units, atk.col, atk.row);
      if (!target) continue;
      let score = PIECE_VALUE[target.type] + 60;
      if (target.type === 'anti_air') score += 45;
      if (target.type === 'commander') score += 2000;
      candidates.push({
        kind: 'ranged_attack',
        unitId: unit.id,
        col: atk.col,
        row: atk.row,
        score,
      });
    }

    // 2. Evaluate moves (skip stacking/docking complexity for cleaner bot turns, prioritize smart tactical play)
    const moves = getMoveOptions(units, unit);
    for (const mv of moves) {
      if (mv.kind === 'stack' || mv.kind === 'dock') continue;
      if (mv.hitsNfz) {
        // Avoid flying into enemy Anti-Air!
        continue;
      }

      let score = Math.random() * 6;
      if (mv.kind === 'capture' && mv.targetUnitId) {
        const target = units.find((u) => u.id === mv.targetUnitId);
        if (target) {
          score += PIECE_VALUE[target.type] + 40;
          if (target.type === 'commander') score += 2000;
        }
      }

      if (mv.givesCheck) {
        score += unit.type === 'jet' && !unit.isStealth ? 240 : 120;
      }

      // Advance cautiously toward the enemy Commander
      if (enemyCmd) {
        const curDist = Math.abs(unit.col - enemyCmd.col) + Math.abs(unit.row - enemyCmd.row);
        const newDist = Math.abs(mv.col - enemyCmd.col) + Math.abs(mv.row - enemyCmd.row);
        if (unit.type === 'jet' || unit.type === 'engineer') {
          score += (curDist - newDist) * 8;
        } else if (unit.type === 'artillery' || unit.type === 'warship') {
          // Prefer lining up orthogonally with enemy units
          const aligned = units.some(
            (e) =>
              e.side === enemySide &&
              e.carriedBy === null &&
              (e.col === mv.col || e.row === mv.row) &&
              Math.abs(e.col - mv.col) + Math.abs(e.row - mv.row) <= 3
          );
          if (aligned) score += 28;
          score += (curDist - newDist) * 3;
        } else if (unit.type === 'commander') {
          // Keep Commander slightly safer in back rows
          score -= Math.max(0, 3 - Math.abs(mv.row - (aiSide === 'enemy' ? 0 : BOARD_ROWS - 1))) * 4;
        }
      }

      // Encourage Jet launching off Warship once sky opens
      if (unit.type === 'jet' && unit.carriedBy !== null) {
        score += 18;
      }

      candidates.push({
        kind: 'move',
        unitId: unit.id,
        col: mv.col,
        row: mv.row,
        score,
      });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0];
}
