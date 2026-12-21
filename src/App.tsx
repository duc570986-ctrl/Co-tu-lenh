import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  Coord,
  GameMode,
  GamePhase,
  LastActionLog,
  MAX_AP_PER_TURN,
  PendingDangerMove,
  PendingStack,
  RIVER_ROW,
  Side,
  SkirmishOpponent,
  STRUCTURE_META,
  Structure,
  StructureType,
  HERO_BONUS_POINTS,
  TutorialStep,
  UNIT_META,
  UNIT_POINTS,
  Unit,
  VisualEffect,
} from './game/types';
import {
  createSkirmishUnits,
  createTutorialUnits,
  firstNfzHit,
  formatCoord,
  getAaCoverageCoords,
  getAttackOptions,
  getAttackRangeCoords,
  getBuildCoords,
  getCargo,
  getMoveOptions,
  getNfzHitsOnPath,
  getNfzSources,
  getNoFlyZones,
  getStructureAt,
  getTerrain,
  getThreatMapForSide,
  getUnitAt,
  getUnstackCoords,
  isCommanderInCheck,
  refreshUnitsForSide,
} from './game/rules';
import { pickAiAction } from './game/ai';
import { sound } from './game/sound';
import { TacticalBoard } from './components/TacticalBoard';
import { TacticalSidebar } from './components/TacticalSidebar';
import {
  DangerFlightModal,
  RulesModal,
  TitleOverlay,
  VictoryModal,
} from './components/GameModals';

const STORAGE_UNLOCK_KEY = 'cotulenh_skirmish_unlocked_v1';

/**
 * Applies deterministic Stack Loss rule when `target` is destroyed:
 * - If Engineer (carrying land/artillery/AA/commander) is destroyed -> ALL units on tile eliminated!
 * - If Warship (carrying Jet) is destroyed -> Jet survives (emerges on tile) but stunnedTurns = 1 (loses next turn)!
 */
function applyDestroyWithStackLoss(
  units: Unit[],
  target: Unit
): { nextUnits: Unit[]; ejectedJet: Unit | null; lostCargo: Unit | null } {
  const cargo = getCargo(units, target.id) ?? null;

  if (target.type === 'warship' && cargo && cargo.type === 'jet') {
    const ejectedJet: Unit = {
      ...cargo,
      carriedBy: null,
      col: target.col,
      row: target.row,
      stunnedTurns: 1,
      moveLeft: 0,
      attackLeft: 0,
    };
    const nextUnits = units
      .filter((u) => u.id !== target.id && u.id !== cargo.id)
      .concat(ejectedJet);
    return { nextUnits, ejectedJet, lostCargo: null };
  }

  // Stack Loss: eliminate carrier AND cargo together
  const nextUnits = units.filter(
    (u) => u.id !== target.id && u.carriedBy !== target.id
  );
  return { nextUnits, ejectedJet: null, lostCargo: cargo };
}

export default function App() {
  const [skirmishUnlocked, setSkirmishUnlocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_UNLOCK_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [mode, setMode] = useState<GameMode>('tutorial');
  const [opponent, setOpponent] = useState<SkirmishOpponent>('ai');
  const [units, setUnits] = useState<Unit[]>(() => createTutorialUnits());
  const [structures, setStructures] = useState<Structure[]>([]);
  const [activeSide, setActiveSide] = useState<Side>('player');
  const [turnCount, setTurnCount] = useState<number>(1);
  const [apLeft, setApLeft] = useState<number>(MAX_AP_PER_TURN);
  const [tutorialStep, setTutorialStep] = useState<TutorialStep>('TURN1_STACK');

  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [hoveredTile, setHoveredTile] = useState<Coord | null>(null);
  const [pendingStack, setPendingStack] = useState<PendingStack | null>(null);
  const [pendingDanger, setPendingDanger] = useState<PendingDangerMove | null>(null);
  const [unstackMode, setUnstackMode] = useState<boolean>(false);
  const [buildMode, setBuildMode] = useState<StructureType | null>(null);

  const [showNfzManual, setShowNfzManual] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);

  const [effects, setEffects] = useState<VisualEffect[]>([]);
  const [shake, setShake] = useState<boolean>(false);
  const [slowMo, setSlowMo] = useState<boolean>(false);
  const [promoBanner, setPromoBanner] = useState<{
    title: string;
    subtitle: string;
    isStealth: boolean;
  } | null>(null);
  const [justPromotedId, setJustPromotedId] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<LastActionLog | null>(null);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [scores, setScores] = useState<{ player: number; enemy: number }>({
    player: 0,
    enemy: 0,
  });

  const timersRef = useRef<number[]>([]);
  const effectSeq = useRef<number>(1);
  const structSeq = useRef<number>(1);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const spawnEffect = useCallback(
    (eff: Omit<VisualEffect, 'id' | 'createdAt'>) => {
      const id = `eff-${effectSeq.current++}`;
      const full: VisualEffect = {
        ...eff,
        id,
        createdAt: Date.now(),
      };
      setEffects((prev) => [...prev, full]);
      schedule(() => {
        setEffects((prev) => prev.filter((item) => item.id !== id));
      }, eff.duration);
    },
    [schedule]
  );

  const triggerShake = useCallback(() => {
    setShake(true);
    schedule(() => setShake(false), 360);
  }, [schedule]);

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) ?? null,
    [units, selectedUnitId]
  );

  const isPreviewOnly = Boolean(selectedUnit && selectedUnit.side !== activeSide);

  const previewOpponentSide: Side = selectedUnit
    ? selectedUnit.side === 'player'
      ? 'enemy'
      : 'player'
    : activeSide === 'player'
    ? 'enemy'
    : 'player';

  const enemyNfz = useMemo(
    () => getNoFlyZones(units, previewOpponentSide),
    [units, previewOpponentSide]
  );

  const showNfzOverlay = useMemo(() => {
    if (enemyNfz.size === 0) return false;
    if (showNfzManual && !isPreviewOnly) return true;
    return Boolean(selectedUnit && selectedUnit.type === 'jet');
  }, [enemyNfz, showNfzManual, selectedUnit, isPreviewOnly]);

  const moveOptions = useMemo(() => {
    if (!selectedUnit || pendingStack || unstackMode || buildMode) return [];
    if (
      !isPreviewOnly &&
      (selectedUnit.moveLeft <= 0 || apLeft <= 0 || selectedUnit.stunnedTurns > 0)
    ) {
      return [];
    }
    return getMoveOptions(units, selectedUnit, structures);
  }, [units, structures, selectedUnit, pendingStack, unstackMode, buildMode, isPreviewOnly, apLeft]);

  const attackOptions = useMemo(() => {
    if (!selectedUnit || pendingStack || unstackMode || buildMode) return [];
    if (
      !isPreviewOnly &&
      (selectedUnit.attackLeft <= 0 || apLeft <= 0 || selectedUnit.stunnedTurns > 0)
    ) {
      return [];
    }
    return getAttackOptions(units, selectedUnit, structures);
  }, [units, structures, selectedUnit, pendingStack, unstackMode, buildMode, isPreviewOnly, apLeft]);

  const rangeCoords = useMemo(() => {
    if (!selectedUnit || pendingStack || unstackMode || buildMode) return [];
    return getAttackRangeCoords(units, selectedUnit, structures);
  }, [units, structures, selectedUnit, pendingStack, unstackMode, buildMode]);

  const aaRadarCoords = useMemo(() => {
    if (!selectedUnit || selectedUnit.type !== 'anti_air') return [];
    return getAaCoverageCoords(selectedUnit);
  }, [selectedUnit]);

  const canOfferUnstack = useMemo(() => {
    if (!selectedUnit || selectedUnit.side !== activeSide) return false;
    if (selectedUnit.type !== 'engineer') return false;
    const cargo = getCargo(units, selectedUnit.id);
    if (!cargo) return false;
    return getUnstackCoords(units, selectedUnit, structures).length > 0;
  }, [selectedUnit, activeSide, units, structures]);

  const canOfferBuild = useMemo(() => {
    if (!selectedUnit || selectedUnit.side !== activeSide) return false;
    if (selectedUnit.type !== 'engineer') return false;
    if (selectedUnit.carriedBy !== null) return false;
    if (getCargo(units, selectedUnit.id)) return false;
    if (selectedUnit.stunnedTurns > 0 || selectedUnit.attackLeft <= 0 || apLeft <= 0) {
      return false;
    }
    return true;
  }, [selectedUnit, activeSide, units, apLeft]);

  const buildCoords = useMemo(() => {
    if (!buildMode || !selectedUnit || !canOfferBuild) return [];
    return getBuildCoords(units, structures, selectedUnit, buildMode);
  }, [buildMode, selectedUnit, canOfferBuild, units, structures]);

  const unstackCoords = useMemo(() => {
    if (!unstackMode || !selectedUnit) return [];
    return getUnstackCoords(units, selectedUnit, structures);
  }, [unstackMode, selectedUnit, units, structures]);

  const inCheckSide: Side | null = useMemo(() => {
    if (isCommanderInCheck(units, 'enemy')) return 'enemy';
    if (isCommanderInCheck(units, 'player')) return 'player';
    return null;
  }, [units]);

  const threatMap = useMemo(
    () => getThreatMapForSide(units, activeSide),
    [units, activeSide]
  );

  const unlockSkirmish = useCallback(() => {
    setSkirmishUnlocked(true);
    try {
      localStorage.setItem(STORAGE_UNLOCK_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  }, []);

  const endTurnForSide = useCallback(
    (currentSide: Side, baseUnits?: Unit[]) => {
      const nextSide: Side = currentSide === 'player' ? 'enemy' : 'player';
      setActiveSide(nextSide);
      setApLeft(MAX_AP_PER_TURN);
      setSelectedUnitId(null);
      setPendingStack(null);
      setPendingDanger(null);
      setUnstackMode(false);
      setBuildMode(null);
      if (currentSide === 'enemy') {
        setTurnCount((t) => t + 1);
      }
      setUnits((prev) => refreshUnitsForSide(baseUnits ?? prev, nextSide));
    },
    []
  );

  const resetGame = useCallback(
    (targetMode: GameMode, nextPhase: GamePhase = 'PLAYING') => {
      clearTimers();
      setMode(targetMode);
      setPhase(nextPhase);
      setUnits(
        targetMode === 'tutorial' ? createTutorialUnits() : createSkirmishUnits()
      );
      setStructures([]);
      setActiveSide('player');
      setTurnCount(1);
      setApLeft(MAX_AP_PER_TURN);
      setTutorialStep(targetMode === 'tutorial' ? 'TURN1_STACK' : 'COMPLETE');
      setSelectedUnitId(null);
      setHoveredTile(null);
      setPendingStack(null);
      setPendingDanger(null);
      setUnstackMode(false);
      setBuildMode(null);
      setEffects([]);
      setShake(false);
      setSlowMo(false);
      setPromoBanner(null);
      setJustPromotedId(null);
      setIsAiThinking(false);
      setShowNfzManual(false);
      setScores({ player: 0, enemy: 0 });
      setLastAction(
        targetMode === 'tutorial'
          ? { text: 'Bắt đầu kịch bản 3 lượt (7×8)', side: 'player', coord: 'D3 → D4' }
          : { text: 'Sẵn sàng giao chiến (3 AP/lượt)', side: 'player' }
      );
    },
    [clearTimers]
  );

  const addCaptureScore = useCallback(
    (scoringSide: Side, target: Unit, lostCargo: Unit | null = null) => {
      const pts =
        UNIT_POINTS[target.type] +
        (target.isHero ? HERO_BONUS_POINTS : 0) +
        (lostCargo
          ? UNIT_POINTS[lostCargo.type] + (lostCargo.isHero ? HERO_BONUS_POINTS : 0)
          : 0);
      setScores((prev) => ({
        ...prev,
        [scoringSide]: prev[scoringSide] + pts,
      }));
    },
    []
  );

  const triggerHeroPromotion = useCallback(
    (unit: Unit, at: Coord, winAfter: boolean) => {
      const becomesStealth = unit.type === 'jet';
      sound.playHeroPromote();
      setSlowMo(true);
      setPhase('PROMOTING');
      setJustPromotedId(unit.id);
      setPromoBanner(
        becomesStealth
          ? {
              title: 'HERO PROMOTED: STEALTH',
              subtitle: 'Tàng hình kích hoạt · Tầm bay 5 ô · Xuyên qua mọi NoFlyZone',
              isStealth: true,
            }
          : {
              title: `ANH HÙNG: ${UNIT_META[unit.type].nameVi.toUpperCase()}`,
              subtitle: '+1 tầm hoạt động · Di chuyển & tấn công chéo 45°',
              isStealth: false,
            }
      );
      spawnEffect({
        kind: 'hero_flash',
        to: at,
        duration: 1050,
      });

      setUnits((prev) =>
        prev.map((u) =>
          u.id === unit.id
            ? {
                ...u,
                isHero: true,
                isStealth: becomesStealth ? true : u.isStealth,
              }
            : u
        )
      );

      schedule(
        () => {
          setSlowMo(false);
          setPromoBanner(null);
          if (winAfter) {
            unlockSkirmish();
            sound.playVictory();
            setTutorialStep('COMPLETE');
            setPhase('VICTORY');
          } else {
            setPhase('PLAYING');
          }
        },
        winAfter ? 1850 : 1400
      );
    },
    [schedule, spawnEffect, unlockSkirmish]
  );

  const executeRangedAttack = useCallback(
    (attacker: Unit, targetCol: number, targetRow: number) => {
      const target = getUnitAt(units, targetCol, targetRow);
      const targetStruct = getStructureAt(structures, targetCol, targetRow);
      if (!target && !targetStruct) return;

      sound.playArtilleryLaunch();
      setSelectedUnitId(null);
      setUnstackMode(false);
      setBuildMode(null);

      const from = { col: attacker.col, row: attacker.row };
      const to = { col: targetCol, row: targetRow };
      const nextAp = Math.max(0, apLeft - 1);

      spawnEffect({ kind: 'shell', from, to, duration: 480 });

      schedule(() => {
        sound.playExplosion();
        triggerShake();
        spawnEffect({ kind: 'explosion', to, duration: 640 });

        // Case 1: Attacking an empty Wall / Bridge directly
        if (!target && targetStruct) {
          const newHp = targetStruct.hp - 1;
          setStructures((prev) =>
            newHp <= 0
              ? prev.filter((s) => s.id !== targetStruct.id)
              : prev.map((s) => (s.id === targetStruct.id ? { ...s, hp: newHp } : s))
          );
          const nextUnits = units.map((u) =>
            u.id === attacker.id
              ? { ...u, attackLeft: Math.max(0, u.attackLeft - 1), moveLeft: 0 }
              : u
          );
          setUnits(nextUnits);
          setApLeft(nextAp);
          setLastAction({
            text:
              newHp <= 0
                ? `${UNIT_META[attacker.type].nameVi} đánh sập ${STRUCTURE_META[targetStruct.type].nameVi}!`
                : `${STRUCTURE_META[targetStruct.type].nameVi} trúng đạn (còn ${newHp}/${targetStruct.maxHp} HP)`,
            side: attacker.side,
            coord: `${formatCoord(from.col, from.row)} ⌖ ${formatCoord(to.col, to.row)}`,
          });
          if (mode === 'skirmish' && nextAp <= 0) {
            endTurnForSide(attacker.side, nextUnits);
          }
          return;
        }

        if (!target) return;

        // Case 2: Target unit sheltered inside a friendly Trench -> Trench absorbs the hit first!
        if (targetStruct && targetStruct.type === 'trench' && targetStruct.side === target.side) {
          const newHp = targetStruct.hp - 1;
          setStructures((prev) =>
            newHp <= 0
              ? prev.filter((s) => s.id !== targetStruct.id)
              : prev.map((s) => (s.id === targetStruct.id ? { ...s, hp: newHp } : s))
          );
          const nextUnits = units.map((u) =>
            u.id === attacker.id
              ? { ...u, attackLeft: Math.max(0, u.attackLeft - 1), moveLeft: 0 }
              : u
          );
          setUnits(nextUnits);
          setApLeft(nextAp);
          setLastAction({
            text:
              newHp <= 0
                ? `Hầm hào sụp đổ sau khi cứu ${UNIT_META[target.type].nameVi}!`
                : `Hầm hào chắn đòn cho ${UNIT_META[target.type].nameVi} (còn ${newHp}/${targetStruct.maxHp} HP)`,
            side: attacker.side,
            coord: `${formatCoord(from.col, from.row)} ⌖ ${formatCoord(to.col, to.row)}`,
          });
          if (mode === 'skirmish' && nextAp <= 0) {
            endTurnForSide(attacker.side, nextUnits);
          }
          return;
        }

        const targetWasAa = target.type === 'anti_air';
        const targetWasCmd = target.type === 'commander';

        const opponentSide: Side = attacker.side === 'player' ? 'enemy' : 'player';
        const { nextUnits: destroyedUnits, ejectedJet, lostCargo } =
          applyDestroyWithStackLoss(units, target);

        addCaptureScore(attacker.side, target, lostCargo);

        const nextUnits = destroyedUnits.map((u) =>
          u.id === attacker.id
            ? { ...u, attackLeft: Math.max(0, u.attackLeft - 1), moveLeft: 0 }
            : u
        );

        const checkAfterShot = isCommanderInCheck(nextUnits, opponentSide);
        const shouldPromote =
          !attacker.isHero && (checkAfterShot || targetWasCmd) && !targetWasAa;
        const finalUnits = shouldPromote
          ? nextUnits.map((u) =>
              u.id === attacker.id
                ? {
                    ...u,
                    isHero: true,
                    isStealth: attacker.type === 'jet' ? true : u.isStealth,
                  }
                : u
            )
          : nextUnits;

        setUnits(finalUnits);
        setApLeft(nextAp);

        let actionText = `${UNIT_META[attacker.type].nameVi} phá hủy ${UNIT_META[target.type].nameVi}`;
        if (ejectedJet) {
          actionText = 'Tàu chiến chìm! Máy bay thoát hiểm (mất 1 lượt kế)';
        } else if (lostCargo) {
          actionText = `Chết cụm! Diệt cả ${UNIT_META[target.type].nameVi} + ${UNIT_META[lostCargo.type].nameVi}`;
        }

        setLastAction({
          text: actionText,
          side: attacker.side,
          coord: `${formatCoord(from.col, from.row)} ⌖ ${formatCoord(to.col, to.row)}`,
        });

        if (targetWasAa) {
          schedule(() => {
            sound.playUnlock();
            spawnEffect({ kind: 'nfz_clear', to, duration: 920 });
          }, 120);
        }

        if (targetWasCmd) {
          if (shouldPromote) {
            triggerHeroPromotion(attacker, from, attacker.side === 'player');
            if (attacker.side === 'enemy') {
              schedule(() => {
                setPhase('DEFEAT');
              }, 1500);
            }
          } else {
            schedule(() => {
              sound.playVictory();
              setPhase(attacker.side === 'player' ? 'VICTORY' : 'DEFEAT');
            }, 600);
          }
          return;
        }

        if (shouldPromote) {
          triggerHeroPromotion(attacker, from, false);
        }

        if (mode === 'tutorial' && targetWasAa && tutorialStep === 'TURN2_FIRE') {
          setTurnCount(3);
          setApLeft(MAX_AP_PER_TURN);
          setTutorialStep('TURN3_SORTIE');
          setUnits(refreshUnitsForSide(finalUnits, 'player'));
          schedule(() => {
            const jet = finalUnits.find((u) => u.id === 'p-jet');
            if (jet) setSelectedUnitId(jet.id);
          }, 550);
          return;
        }

        if (mode === 'skirmish' && nextAp <= 0) {
          endTurnForSide(attacker.side, finalUnits);
        }
      }, 460);
    },
    [
      units,
      structures,
      apLeft,
      mode,
      tutorialStep,
      spawnEffect,
      schedule,
      triggerShake,
      addCaptureScore,
      triggerHeroPromotion,
      endTurnForSide,
    ]
  );

  const commitMove = useCallback(
    (mover: Unit, toCol: number, toRow: number, ignoreDangerModal = false) => {
      const enemyNfzForMover = getNoFlyZones(
        units,
        mover.side === 'player' ? 'enemy' : 'player'
      );
      const options = getMoveOptions(units, mover, structures);
      const mv = options.find((o) => o.col === toCol && o.row === toRow);
      if (!mv) return;

      // Intercept Supercover NFZ hit with pre-click DANGER: SHOT DOWN modal!
      if (mv.hitsNfz && !ignoreDangerModal) {
        sound.playDangerWarning();
        const hitCells = getNfzHitsOnPath(mv.path, enemyNfzForMover);
        setPendingDanger({
          unitId: mover.id,
          toCol,
          toRow,
          hitCells,
          allowProceed: mode === 'skirmish',
        });
        return;
      }

      const nextAp = Math.max(0, apLeft - 1);

      // Confirmed suicide / flak intercept in Skirmish
      if (mv.hitsNfz && ignoreDangerModal && mode === 'skirmish') {
        const hitCoord = firstNfzHit(mv.path, enemyNfzForMover) ?? {
          col: toCol,
          row: toRow,
        };
        sound.playJetWhoosh();
        spawnEffect({
          kind: 'jet_trail',
          from: { col: mover.col, row: mover.row },
          to: hitCoord,
          duration: 380,
        });
        schedule(() => {
          sound.playExplosion();
          triggerShake();
          spawnEffect({ kind: 'flak_intercept', to: hitCoord, duration: 700 });
          const remaining = units.filter((u) => u.id !== mover.id);
          addCaptureScore(mover.side === 'player' ? 'enemy' : 'player', mover);
          setUnits(remaining);
          setApLeft(nextAp);
          setSelectedUnitId(null);
          setLastAction({
            text: `Máy bay bị bắn rơi tại ${formatCoord(hitCoord.col, hitCoord.row)}!`,
            side: mover.side,
            coord: formatCoord(hitCoord.col, hitCoord.row),
          });
          if (nextAp <= 0) {
            endTurnForSide(mover.side, remaining);
          }
        }, 240);
        return;
      }

      // Dock Jet onto friendly Warship (consumes both move and attack)
      if (mv.kind === 'dock' && mv.targetUnitId) {
        sound.playStack();
        const docked = units.map((u) =>
          u.id === mover.id
            ? {
                ...u,
                col: toCol,
                row: toRow,
                carriedBy: mv.targetUnitId!,
                moveLeft: 0,
                attackLeft: 0,
              }
            : u
        );
        setUnits(docked);
        setApLeft(nextAp);
        setSelectedUnitId(null);
        setLastAction({
          text: 'Máy bay đã hạ cánh lên Tàu chiến',
          side: mover.side,
          coord: formatCoord(toCol, toRow),
        });
        if (mode === 'skirmish' && nextAp <= 0) {
          endTurnForSide(mover.side, docked);
        }
        return;
      }

      const crossedRiver =
        mover.type === 'engineer' &&
        (mv.path.some((p) => getTerrain(p.col, p.row) === 'river') ||
          getTerrain(toCol, toRow) === 'river');

      const fromCoord = { col: mover.col, row: mover.row };
      const cargo = getCargo(units, mover.id);

      if (mover.type === 'jet') {
        sound.playJetWhoosh();
        spawnEffect({
          kind: 'jet_trail',
          from: fromCoord,
          to: { col: toCol, row: toRow },
          duration: 460,
        });
      } else if (crossedRiver) {
        sound.playWaterSplash();
        spawnEffect({
          kind: 'pontoon',
          from: fromCoord,
          to: { col: toCol, row: toRow },
          duration: 1450,
        });
      } else {
        sound.playMove();
      }

      const capturedTarget =
        mv.kind === 'capture'
          ? units.find((u) => u.id === mv.targetUnitId) ?? null
          : null;

      let workingUnits = units;
      let ejectedJet: Unit | null = null;
      let lostCargo: Unit | null = null;

      if (capturedTarget) {
        sound.playExplosion();
        spawnEffect({
          kind: 'explosion',
          to: { col: toCol, row: toRow },
          duration: 520,
        });
        // Friendly trench protects defender against melee/jet capture once
        const defenderStruct = getStructureAt(structures, toCol, toRow);
        if (
          defenderStruct &&
          defenderStruct.type === 'trench' &&
          defenderStruct.side === capturedTarget.side
        ) {
          const newHp = defenderStruct.hp - 1;
          setStructures((prev) =>
            newHp <= 0
              ? prev.filter((s) => s.id !== defenderStruct.id)
              : prev.map((s) => (s.id === defenderStruct.id ? { ...s, hp: newHp } : s))
          );
          const exhaustedUnits = units.map((u) =>
            u.id === mover.id
              ? { ...u, moveLeft: Math.max(0, u.moveLeft - 1), attackLeft: 0 }
              : u
          );
          setUnits(exhaustedUnits);
          setApLeft(nextAp);
          setSelectedUnitId(null);
          setLastAction({
            text:
              newHp <= 0
                ? `Hầm hào sụp đổ khi cản ${UNIT_META[mover.type].nameVi}!`
                : `Hầm hào chắn đòn cho ${UNIT_META[capturedTarget.type].nameVi} (còn ${newHp}/${defenderStruct.maxHp} HP)`,
            side: mover.side,
            coord: formatCoord(toCol, toRow),
          });
          if (mode === 'skirmish' && nextAp <= 0) {
            endTurnForSide(mover.side, exhaustedUnits);
          }
          return;
        }
        const res = applyDestroyWithStackLoss(units, capturedTarget);
        workingUnits = res.nextUnits;
        ejectedJet = res.ejectedJet;
        lostCargo = res.lostCargo;
        addCaptureScore(mover.side, capturedTarget, lostCargo);
      }

      const nextUnits = workingUnits.map((u) => {
        if (u.id === mover.id) {
          // Strict 1 action per unit per turn: moving consumes attackLeft as well
          return {
            ...u,
            col: toCol,
            row: toRow,
            carriedBy: null,
            moveLeft: 0,
            attackLeft: 0,
          };
        }
        if (cargo && u.id === cargo.id) {
          // Embarked cargo (e.g. Jet on moving Warship) cannot slingshot off in the same turn
          return {
            ...u,
            col: toCol,
            row: toRow,
            moveLeft: 0,
            attackLeft: 0,
          };
        }
        return u;
      });

      setUnits(nextUnits);
      setApLeft(nextAp);
      setSelectedUnitId(null);
      setUnstackMode(false);

      let actionText = `${UNIT_META[mover.type].nameVi} di chuyển`;
      if (capturedTarget) {
        if (ejectedJet) {
          actionText = 'Tàu chiến chìm! Máy bay thoát hiểm (mất 1 lượt kế)';
        } else if (lostCargo) {
          actionText = `Chết cụm! Diệt cả ${UNIT_META[capturedTarget.type].nameVi} + ${UNIT_META[lostCargo.type].nameVi}`;
        } else {
          actionText = `${UNIT_META[mover.type].nameVi} hạ ${UNIT_META[capturedTarget.type].nameVi}`;
        }
      } else if (crossedRiver && cargo) {
        actionText = `Công binh cõng ${UNIT_META[cargo.type].nameVi} vượt DEEP_WATER!`;
      }

      setLastAction({
        text: actionText,
        side: mover.side,
        coord: `${formatCoord(fromCoord.col, fromCoord.row)} → ${formatCoord(toCol, toRow)}`,
      });

      const enemyCmdAlive = nextUnits.some(
        (u) => u.side !== mover.side && u.type === 'commander'
      );

      // Tutorial Turn 1 complete: crossed y=3 DEEP_WATER onto North bank
      if (
        mode === 'tutorial' &&
        tutorialStep === 'TURN1_CROSS' &&
        mover.type === 'engineer' &&
        cargo &&
        toRow < RIVER_ROW
      ) {
        setTurnCount(2);
        setApLeft(MAX_AP_PER_TURN);
        setTutorialStep('TURN2_UNSTACK');
        setUnits(refreshUnitsForSide(nextUnits, 'player'));
        setSelectedUnitId(mover.id);
        return;
      }

      // Hero Promotion! ANY unit giving direct Check (or capturing Enemy Commander) becomes a Hero
      // (Jets additionally become Stealth Jets ignoring all NoFlyZones)
      const opponentSide: Side = mover.side === 'player' ? 'enemy' : 'player';
      const checkAfterMove =
        mv.givesCheck || isCommanderInCheck(nextUnits, opponentSide);
      if (!mover.isHero && (checkAfterMove || !enemyCmdAlive)) {
        const promotedUnits = nextUnits.map((u) =>
          u.id === mover.id
            ? {
                ...u,
                isHero: true,
                isStealth: mover.type === 'jet' ? true : u.isStealth,
              }
            : u
        );
        const winMatch =
          (mode === 'tutorial' && mover.type === 'jet') || !enemyCmdAlive;
        if (winMatch && mover.side === 'player') {
          triggerHeroPromotion(mover, { col: toCol, row: toRow }, true);
          return;
        }
        if (winMatch && mover.side === 'enemy') {
          triggerHeroPromotion(mover, { col: toCol, row: toRow }, false);
          schedule(() => {
            setPhase('DEFEAT');
          }, 1500);
          return;
        }
        triggerHeroPromotion(mover, { col: toCol, row: toRow }, false);
        if (mode === 'skirmish' && nextAp <= 0) {
          endTurnForSide(mover.side, promotedUnits);
        }
        return;
      }

      if (!enemyCmdAlive) {
        sound.playVictory();
        setPhase(mover.side === 'player' ? 'VICTORY' : 'DEFEAT');
        return;
      }

      if (mode === 'skirmish' && nextAp <= 0) {
        endTurnForSide(mover.side, nextUnits);
      }
    },
    [
      units,
      structures,
      apLeft,
      mode,
      tutorialStep,
      spawnEffect,
      schedule,
      triggerShake,
      addCaptureScore,
      triggerHeroPromotion,
      endTurnForSide,
    ]
  );

  // Confirm STACK popup (1 AP because unit moved into ally tile to combine)
  const handleConfirmStack = useCallback(() => {
    if (!pendingStack) return;
    const mover = units.find((u) => u.id === pendingStack.moverId);
    const target = units.find((u) => u.id === pendingStack.targetId);
    if (!mover || !target) {
      setPendingStack(null);
      return;
    }

    const engineer = mover.type === 'engineer' ? mover : target;
    const cargo = mover.type === 'engineer' ? target : mover;
    const nextAp = Math.max(0, apLeft - 1);

    sound.playStack();
    const nextUnits = units.map((u) => {
      if (u.id === engineer.id) {
        return {
          ...u,
          col: pendingStack.col,
          row: pendingStack.row,
          carriedBy: null,
          // Tutorial Turn 1 lets the combined pair immediately cross the river
          moveLeft: mode === 'tutorial' && tutorialStep === 'TURN1_STACK' ? 1 : 0,
          attackLeft: 0,
        };
      }
      if (u.id === cargo.id) {
        return {
          ...u,
          col: pendingStack.col,
          row: pendingStack.row,
          carriedBy: engineer.id,
          moveLeft: 0,
          attackLeft: 0,
        };
      }
      return u;
    });

    setUnits(nextUnits);
    setApLeft(nextAp);
    setPendingStack(null);
    setSelectedUnitId(engineer.id);
    setLastAction({
      text: `STACK (1 AP): Công binh + ${UNIT_META[cargo.type].nameVi}`,
      side: engineer.side,
      coord: formatCoord(pendingStack.col, pendingStack.row),
    });

    if (mode === 'tutorial' && tutorialStep === 'TURN1_STACK') {
      setTutorialStep('TURN1_CROSS');
      return;
    }

    if (mode === 'skirmish' && nextAp <= 0) {
      endTurnForSide(engineer.side, nextUnits);
    }
  }, [pendingStack, units, apLeft, mode, tutorialStep, endTurnForSide]);

  const handleTileClick = useCallback(
    (col: number, row: number) => {
      if (phase !== 'PLAYING' || isAiThinking) return;

      if (pendingStack) {
        setPendingStack(null);
      }

      // 0. Handle Engineer Fortification Build / Repair (1 AP)
      if (buildMode && selectedUnit && selectedUnit.type === 'engineer') {
        const valid = getBuildCoords(units, structures, selectedUnit, buildMode).some(
          (c) => c.col === col && c.row === row
        );
        if (valid) {
          sound.playBuild();
          const existing = getStructureAt(structures, col, row);
          if (existing && existing.type === buildMode && existing.side === activeSide) {
            setStructures((prev) =>
              prev.map((s) => (s.id === existing.id ? { ...s, hp: s.maxHp } : s))
            );
          } else {
            const newStruct: Structure = {
              id: `st-${structSeq.current++}`,
              type: buildMode,
              side: activeSide,
              col,
              row,
              hp: STRUCTURE_META[buildMode].maxHp,
              maxHp: STRUCTURE_META[buildMode].maxHp,
            };
            setStructures((prev) => [...prev, newStruct]);
          }
          const nextAp = Math.max(0, apLeft - 1);
          const nextUnits = units.map((u) =>
            u.id === selectedUnit.id
              ? { ...u, attackLeft: 0, moveLeft: 0 }
              : u
          );
          setUnits(nextUnits);
          setApLeft(nextAp);
          setLastAction({
            text: existing
              ? `Sửa chữa ${STRUCTURE_META[buildMode].nameVi}`
              : `Xây ${STRUCTURE_META[buildMode].nameVi} (1 AP)`,
            side: activeSide,
            coord: formatCoord(col, row),
          });
          setBuildMode(null);
          if (mode === 'skirmish' && nextAp <= 0) {
            endTurnForSide(activeSide, nextUnits);
          }
          return;
        }
        setBuildMode(null);
      }

      // 1. Handle UNSTACK (0 AP when standing still!)
      if (unstackMode && selectedUnit && selectedUnit.type === 'engineer') {
        const cargo = getCargo(units, selectedUnit.id);
        const valid = getUnstackCoords(units, selectedUnit, structures).some(
          (c) => c.col === col && c.row === row
        );
        if (valid && cargo) {
          sound.playUnstack();
          setUnits((prev) =>
            prev.map((u) => {
              if (u.id === selectedUnit.id) {
                return { ...u, col, row };
              }
              if (u.id === cargo.id) {
                return { ...u, carriedBy: null };
              }
              return u;
            })
          );
          setUnstackMode(false);
          setSelectedUnitId(cargo.id);
          setLastAction({
            text: `UNSTACK (0 AP): ${UNIT_META[cargo.type].nameVi} sẵn sàng bắn!`,
            side: activeSide,
            coord: formatCoord(cargo.col, cargo.row),
          });
          if (mode === 'tutorial' && tutorialStep === 'TURN2_UNSTACK') {
            setTutorialStep('TURN2_FIRE');
          }
          return;
        }
        setUnstackMode(false);
      }

      // 2. Active side actions (only when selecting own unit with remaining AP)
      if (selectedUnit && selectedUnit.side === activeSide) {
        const atk = attackOptions.find((a) => a.col === col && a.row === row);
        if (atk) {
          executeRangedAttack(selectedUnit, col, row);
          return;
        }

        const mv = moveOptions.find((m) => m.col === col && m.row === row);
        if (mv) {
          if (mv.kind === 'stack' && mv.targetUnitId) {
            sound.playSelect();
            setPendingStack({
              moverId: selectedUnit.id,
              targetId: mv.targetUnitId,
              col,
              row,
            });
            return;
          }
          commitMove(selectedUnit, col, row);
          return;
        }
      }

      // 3. Select / toggle friendly unit
      const clickedCarrier = getUnitAt(units, col, row);
      if (clickedCarrier && clickedCarrier.side === activeSide) {
        sound.playSelect();
        const cargo = getCargo(units, clickedCarrier.id);
        if (clickedCarrier.type === 'warship' && cargo && cargo.type === 'jet') {
          setSelectedUnitId(selectedUnitId === cargo.id ? clickedCarrier.id : cargo.id);
        } else {
          setSelectedUnitId(clickedCarrier.id);
        }
        setUnstackMode(false);
        return;
      }

      // 4. Read-only inspection of enemy unit (including toggle on Warship+Jet)
      if (clickedCarrier) {
        sound.playSelect();
        const cargo = getCargo(units, clickedCarrier.id);
        if (clickedCarrier.type === 'warship' && cargo && cargo.type === 'jet') {
          setSelectedUnitId(selectedUnitId === cargo.id ? clickedCarrier.id : cargo.id);
        } else {
          setSelectedUnitId(clickedCarrier.id);
        }
        setUnstackMode(false);
        setBuildMode(null);
        return;
      }

      setSelectedUnitId(null);
      setUnstackMode(false);
      setBuildMode(null);
    },
    [
      phase,
      isAiThinking,
      pendingStack,
      buildMode,
      unstackMode,
      selectedUnit,
      units,
      structures,
      activeSide,
      apLeft,
      mode,
      tutorialStep,
      attackOptions,
      moveOptions,
      selectedUnitId,
      executeRangedAttack,
      commitMove,
      endTurnForSide,
    ]
  );

  // Skirmish AI Turn Loop (executes 1 action per beat until AP spent or no legal actions remain)
  useEffect(() => {
    if (
      phase !== 'PLAYING' ||
      mode !== 'skirmish' ||
      opponent !== 'ai' ||
      activeSide !== 'enemy' ||
      pendingDanger
    ) {
      setIsAiThinking(false);
      return;
    }

    if (apLeft <= 0) {
      setIsAiThinking(false);
      endTurnForSide('enemy');
      return;
    }

    let cancelled = false;
    setIsAiThinking(true);

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      const action = pickAiAction(units, 'enemy', structures);
      if (!action) {
        setIsAiThinking(false);
        endTurnForSide('enemy');
        return;
      }
      const actor = units.find((u) => u.id === action.unitId);
      if (!actor || actor.stunnedTurns > 0) {
        setIsAiThinking(false);
        endTurnForSide('enemy');
        return;
      }
      if (action.kind === 'ranged_attack' && actor.attackLeft > 0) {
        executeRangedAttack(actor, action.col, action.row);
      } else if (action.kind === 'move' && actor.moveLeft > 0) {
        commitMove(actor, action.col, action.row, true);
      } else {
        setIsAiThinking(false);
        endTurnForSide('enemy');
      }
    }, 620);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [
    phase,
    mode,
    opponent,
    activeSide,
    apLeft,
    units,
    structures,
    pendingDanger,
    executeRangedAttack,
    commitMove,
    endTurnForSide,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedUnitId(null);
        setPendingStack(null);
        setPendingDanger(null);
        setUnstackMode(false);
        setBuildMode(null);
        setShowRules(false);
      } else if (e.key.toLowerCase() === 'r' && phase !== 'TITLE') {
        resetGame(mode, 'PLAYING');
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((prev) => {
          sound.muted = !prev;
          return !prev;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, mode, resetGame]);

  const toggleMute = () => {
    setMuted((prev) => {
      sound.muted = !prev;
      return !prev;
    });
  };

  const enemyNfzCount = useMemo(
    () => getNfzSources(units, 'enemy').length,
    [units]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#0B121C] text-slate-100">
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <header className="relative z-20 flex items-center justify-between gap-8 px-5 sm:px-8 h-14 border-b border-slate-800/80 bg-[#0B121C]/90 backdrop-blur-sm">
        <span className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Cờ Tư Lệnh
        </span>

        <nav className="hidden sm:flex items-center gap-6 text-sm text-slate-400">
          <button
            type="button"
            onClick={() => resetGame('tutorial', 'PLAYING')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'tutorial' && phase !== 'TITLE'
                ? 'text-white font-semibold'
                : 'hover:text-white'
            }`}
          >
            Hướng dẫn
          </button>
          <button
            type="button"
            onClick={() => skirmishUnlocked && resetGame('skirmish', 'PLAYING')}
            disabled={!skirmishUnlocked}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              !skirmishUnlocked
                ? 'text-slate-600 cursor-not-allowed'
                : mode === 'skirmish' && phase !== 'TITLE'
                ? 'text-white font-semibold cursor-pointer'
                : 'hover:text-white cursor-pointer'
            }`}
          >
            Skirmish
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Luật chơi
          </button>
        </nav>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700/70 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span className="hidden sm:inline">{muted ? 'Tắt tiếng' : 'Âm thanh'}</span>
        </button>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-7 flex flex-col lg:flex-row items-start justify-center gap-6 lg:gap-9">
        <div className="flex-1 w-full flex flex-col items-center">
          <TacticalBoard
            units={units}
            structures={structures}
            activeSide={activeSide}
            selectedUnit={selectedUnit}
            isPreviewOnly={isPreviewOnly}
            moveOptions={moveOptions}
            attackOptions={attackOptions}
            rangeCoords={rangeCoords}
            aaRadarCoords={aaRadarCoords}
            threatMap={threatMap}
            enemyNfz={enemyNfz}
            showNfzOverlay={showNfzOverlay}
            hoveredTile={hoveredTile}
            pendingStack={pendingStack}
            unstackMode={unstackMode}
            unstackCoords={unstackCoords}
            canOfferUnstack={canOfferUnstack}
            buildMode={buildMode}
            buildCoords={buildCoords}
            canOfferBuild={canOfferBuild}
            effects={effects}
            shake={shake}
            slowMo={slowMo}
            tutorialStep={mode === 'tutorial' ? tutorialStep : null}
            justPromotedId={justPromotedId}
            inCheckSide={inCheckSide}
            onTileClick={handleTileClick}
            onTileHover={setHoveredTile}
            onConfirmStack={handleConfirmStack}
            onCancelStack={() => setPendingStack(null)}
            onStartUnstack={() => {
              sound.playSelect();
              setBuildMode(null);
              setUnstackMode(true);
            }}
            onSelectBuildMode={(type) => {
              sound.playSelect();
              setUnstackMode(false);
              setBuildMode(type);
            }}
            onSwitchSubUnit={(unitId) => {
              sound.playSelect();
              setBuildMode(null);
              setSelectedUnitId(unitId);
            }}
          />
        </div>

        <TacticalSidebar
          mode={mode}
          turnCount={turnCount}
          activeSide={activeSide}
          tutorialStep={tutorialStep}
          selectedUnit={selectedUnit}
          units={units}
          skirmishUnlocked={skirmishUnlocked}
          opponent={opponent}
          enemyNfzCount={enemyNfzCount}
          showNfzManual={showNfzManual}
          inCheckSide={inCheckSide}
          lastAction={lastAction}
          isAiThinking={isAiThinking}
          apLeft={apLeft}
          maxAp={MAX_AP_PER_TURN}
          scores={scores}
          threatMap={threatMap}
          buildMode={buildMode}
          canOfferBuild={canOfferBuild}
          onSelectBuildMode={(type) => {
            sound.playSelect();
            setUnstackMode(false);
            setBuildMode(type);
          }}
          onSelectUnit={(id) => {
            sound.playSelect();
            setBuildMode(null);
            setSelectedUnitId(id);
          }}
          onEndTurn={() => endTurnForSide(activeSide)}
          onReset={() => resetGame(mode, 'PLAYING')}
          onSelectMode={(next) => resetGame(next, 'PLAYING')}
          onToggleOpponent={setOpponent}
          onToggleNfzPreview={() => setShowNfzManual((v) => !v)}
          onOpenRules={() => setShowRules(true)}
        />
      </main>

      {promoBanner && (
        <div className="pointer-events-none fixed inset-x-0 top-1/2 -translate-y-1/2 z-40 flex items-center justify-center px-4">
          <div
            className={`banner-sweep px-8 py-4 rounded-xl bg-slate-950/92 border-y-2 text-center ${
              promoBanner.isStealth
                ? 'border-cyan-400 shadow-[0_0_50px_rgba(34,211,238,0.45)]'
                : 'border-amber-400 shadow-[0_0_50px_rgba(251,191,36,0.4)]'
            }`}
          >
            <div
              className={`font-display text-4xl sm:text-5xl font-bold tracking-wider ${
                promoBanner.isStealth ? 'text-cyan-300' : 'text-amber-300'
              }`}
            >
              {promoBanner.title}
            </div>
            <div className="mt-1 text-xs font-mono text-sky-100">
              {promoBanner.subtitle}
            </div>
          </div>
        </div>
      )}

      {phase === 'TITLE' && (
        <TitleOverlay
          skirmishUnlocked={skirmishUnlocked}
          onStartTutorial={() => resetGame('tutorial', 'PLAYING')}
          onStartSkirmish={() => resetGame('skirmish', 'PLAYING')}
        />
      )}

      {(phase === 'VICTORY' || phase === 'DEFEAT') && (
        <VictoryModal
          mode={mode}
          victory={phase === 'VICTORY'}
          scores={scores}
          onPlaySkirmish={() => resetGame('skirmish', 'PLAYING')}
          onReplay={() => resetGame(mode, 'PLAYING')}
        />
      )}

      {pendingDanger && (
        <DangerFlightModal
          hitCells={pendingDanger.hitCells}
          allowProceed={pendingDanger.allowProceed}
          onAbort={() => setPendingDanger(null)}
          onProceed={() => {
            const danger = pendingDanger;
            setPendingDanger(null);
            const jet = units.find((u) => u.id === danger.unitId);
            if (jet) commitMove(jet, danger.toCol, danger.toRow, true);
          }}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
