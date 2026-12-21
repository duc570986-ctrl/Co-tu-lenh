import {
  getAttackOptions,
  getMoveOptions,
  getStructureAt,
  getUnitAt,
} from './rules';
import { BOARD_ROWS, Side, Structure, Unit, UnitType } from './types';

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

/**
 * Evaluates legal moves and ranged attacks for `aiSide` using the FULL board
 * (`units` + `structures`) while respecting each unit's `moveLeft`, `attackLeft`,
 * and `stunnedTurns` so the AI never attempts an illegal or blocked action.
 */
export function pickAiAction(
  units: Unit[],
  aiSide: Side,
  structures: Structure[] = []
): AiAction | null {
  const candidates: AiAction[] = [];
  const enemySide: Side = aiSide === 'player' ? 'enemy' : 'player';
  const myUnits = units.filter((u) => u.side === aiSide && u.stunnedTurns === 0);
  const enemyCmd = units.find((u) => u.side === enemySide && u.type === 'commander');

  for (const unit of myUnits) {
    // 1. Evaluate ranged attacks (only if attackLeft > 0)
    if (unit.attackLeft > 0 && unit.carriedBy === null) {
      const attacks = getAttackOptions(units, unit, structures);
      for (const atk of attacks) {
        const target = getUnitAt(units, atk.col, atk.row);
        const struct = getStructureAt(structures, atk.col, atk.row);
        let score = 0;

        if (target && target.side === enemySide) {
          score = PIECE_VALUE[target.type] + 65;
          if (target.type === 'anti_air') score += 45;
          if (target.type === 'commander') score += 2000;
        } else if (struct && struct.side === enemySide) {
          score = struct.type === 'bridge' ? 75 : 55;
        } else {
          continue;
        }

        candidates.push({
          kind: 'ranged_attack',
          unitId: unit.id,
          col: atk.col,
          row: atk.row,
          score,
        });
      }
    }

    // 2. Evaluate moves (only if moveLeft > 0)
    if (unit.moveLeft > 0) {
      const moves = getMoveOptions(units, unit, structures);
      for (const mv of moves) {
        if (mv.kind === 'stack' || mv.kind === 'dock') continue;
        if (mv.hitsNfz) continue;

        let score = Math.random() * 8;
        if (mv.kind === 'capture' && mv.targetUnitId) {
          const target = units.find((u) => u.id === mv.targetUnitId);
          if (target) {
            score += PIECE_VALUE[target.type] + 45;
            if (target.type === 'commander') score += 2000;
          }
        }

        if (mv.givesCheck) {
          score += unit.type === 'jet' && !unit.isStealth ? 240 : 130;
        }

        if (enemyCmd) {
          const curDist = Math.abs(unit.col - enemyCmd.col) + Math.abs(unit.row - enemyCmd.row);
          const newDist = Math.abs(mv.col - enemyCmd.col) + Math.abs(mv.row - enemyCmd.row);
          if (unit.type === 'jet' || unit.type === 'engineer') {
            score += (curDist - newDist) * 10;
          } else if (unit.type === 'artillery' || unit.type === 'warship') {
            const aligned = units.some(
              (e) =>
                e.side === enemySide &&
                e.carriedBy === null &&
                (e.col === mv.col || e.row === mv.row) &&
                Math.abs(e.col - mv.col) + Math.abs(e.row - mv.row) <= 4
            );
            if (aligned) score += 28;
            score += (curDist - newDist) * 4;
          } else if (unit.type === 'anti_air') {
            score += (curDist - newDist) * 3;
          } else if (unit.type === 'commander') {
            // Keep Commander safer in back rows
            score -= Math.max(0, 3 - Math.abs(mv.row - (aiSide === 'enemy' ? 0 : BOARD_ROWS - 1))) * 5;
          }
        }

        // Encourage Jet launching off Warship once airborne lane is safe
        if (unit.type === 'jet' && unit.carriedBy !== null) {
          score += 20;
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
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0];
}
