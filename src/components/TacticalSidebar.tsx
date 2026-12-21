import React from 'react';
import {
  RotateCcw,
  Lock,
  ShieldAlert,
  Crosshair,
  ChevronRight,
  Users,
  Bot,
  BookOpen,
  AlertTriangle,
  FastForward,
  Hammer,
} from 'lucide-react';
import {
  GameMode,
  LastActionLog,
  Side,
  SkirmishOpponent,
  STRUCTURE_META,
  StructureType,
  TutorialStep,
  UNIT_META,
  Unit,
} from '../game/types';
import { formatCoord, getCargo, getTutorialObjective } from '../game/rules';
import { UnitGlyph } from './UnitSprite';

interface TacticalSidebarProps {
  mode: GameMode;
  turnCount: number;
  activeSide: Side;
  tutorialStep: TutorialStep;
  selectedUnit: Unit | null;
  units: Unit[];
  skirmishUnlocked: boolean;
  opponent: SkirmishOpponent;
  enemyNfzCount: number;
  showNfzManual: boolean;
  inCheckSide: Side | null;
  lastAction: LastActionLog | null;
  isAiThinking: boolean;
  apLeft: number;
  maxAp: number;
  scores: { player: number; enemy: number };
  threatMap: Map<string, Unit[]>;
  buildMode: StructureType | null;
  canOfferBuild: boolean;
  onSelectBuildMode: (type: StructureType | null) => void;
  onSelectUnit: (unitId: string) => void;
  onEndTurn: () => void;
  onReset: () => void;
  onSelectMode: (mode: GameMode) => void;
  onToggleOpponent: (opp: SkirmishOpponent) => void;
  onToggleNfzPreview: () => void;
  onOpenRules: () => void;
}

export const TacticalSidebar: React.FC<TacticalSidebarProps> = ({
  mode,
  turnCount,
  activeSide,
  tutorialStep,
  selectedUnit,
  units,
  skirmishUnlocked,
  opponent,
  enemyNfzCount,
  showNfzManual,
  inCheckSide,
  lastAction,
  isAiThinking,
  apLeft,
  maxAp,
  scores,
  threatMap,
  buildMode,
  canOfferBuild,
  onSelectBuildMode,
  onSelectUnit,
  onEndTurn,
  onReset,
  onSelectMode,
  onToggleOpponent,
  onToggleNfzPreview,
  onOpenRules,
}) => {
  const objective = getTutorialObjective(tutorialStep);
  const selectedMeta = selectedUnit ? UNIT_META[selectedUnit.type] : null;
  const selectedCargo = selectedUnit ? getCargo(units, selectedUnit.id) : undefined;

  const playerAlive = units.filter((u) => u.side === 'player').length;
  const enemyAlive = units.filter((u) => u.side === 'enemy').length;

  const turnStepIndex =
    tutorialStep === 'TURN1_STACK' || tutorialStep === 'TURN1_CROSS'
      ? 1
      : tutorialStep === 'TURN2_UNSTACK' || tutorialStep === 'TURN2_FIRE'
      ? 2
      : 3;

  return (
    <aside className="flex flex-col gap-5 w-full lg:w-[340px] shrink-0">
      {/* Mode selector (segmented buttons) */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111A24] border border-slate-700/60">
        <button
          type="button"
          onClick={() => onSelectMode('tutorial')}
          className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'tutorial'
              ? 'bg-sky-500 text-slate-950'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          Hướng dẫn (3 lượt)
        </button>
        <button
          type="button"
          onClick={() => onSelectMode('skirmish')}
          disabled={!skirmishUnlocked}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            mode === 'skirmish'
              ? 'bg-sky-500 text-slate-950 cursor-pointer'
              : skirmishUnlocked
              ? 'text-slate-300 hover:text-white hover:bg-slate-800/70 cursor-pointer'
              : 'text-slate-500 cursor-not-allowed'
          }`}
        >
          {!skirmishUnlocked && <Lock className="w-3.5 h-3.5 shrink-0" />}
          <span>Skirmish</span>
        </button>
      </div>

      {/* Primary objective / turn status panel */}
      <section className="rounded-xl bg-[#111A24] border border-slate-700/60 p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {mode === 'tutorial' ? objective.turnLabel : `Lượt ${turnCount}`}
          </span>
          <span
            className={`text-xs font-semibold ${
              activeSide === 'player' ? 'text-sky-300' : 'text-rose-300'
            }`}
          >
            {activeSide === 'player'
              ? 'Lượt Quân Ta'
              : isAiThinking
              ? 'AI đang tính...'
              : 'Lượt Quân Địch'}
          </span>
        </div>

        {/* Action Points (AP) bar */}
        <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-lg bg-slate-900/75 border border-slate-800">
          <span className="font-mono text-xs text-slate-400">
            AP: <strong className="text-sky-300 tabular-nums">{apLeft}/{maxAp}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: maxAp }).map((_, idx) => (
              <span
                key={idx}
                className={`w-5 h-2 rounded-sm transition-colors ${
                  idx < apLeft ? 'bg-sky-400' : 'bg-slate-700'
                }`}
              />
            ))}
          </div>
          {mode === 'skirmish' && !isAiThinking && (
            <button
              type="button"
              onClick={onEndTurn}
              className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              <FastForward className="w-3 h-3" />
              <span>Hết lượt</span>
            </button>
          )}
        </div>

        {mode === 'tutorial' ? (
          <>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white leading-tight">
                {objective.title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                {objective.instruction}
              </p>
            </div>

            {/* Clean 3-turn progress bar */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                { idx: 1, label: 'Cõng & Vượt' },
                { idx: 2, label: 'Phá Cao xạ' },
                { idx: 3, label: 'Tàng hình' },
              ].map((s) => {
                const done =
                  tutorialStep === 'COMPLETE' || s.idx < turnStepIndex;
                const current =
                  tutorialStep !== 'COMPLETE' && s.idx === turnStepIndex;
                return (
                  <div key={s.idx} className="flex flex-col gap-1.5">
                    <div
                      className={`h-1.5 rounded-full transition-colors ${
                        done
                          ? 'bg-emerald-400'
                          : current
                          ? 'bg-sky-400'
                          : 'bg-slate-700'
                      }`}
                    />
                    <span
                      className={`text-[11px] font-medium truncate ${
                        done
                          ? 'text-emerald-300'
                          : current
                          ? 'text-sky-200'
                          : 'text-slate-500'
                      }`}
                    >
                      {s.idx}. {s.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400">Gợi ý tọa độ</span>
              <span className="font-mono font-semibold text-amber-300 flex items-center gap-1">
                <ChevronRight className="w-3.5 h-3.5" />
                {objective.targetHint}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between text-sm">
              <div className="flex flex-col">
                <span className="text-xs text-slate-400">Quân Ta</span>
                <span className="font-mono text-xl font-semibold text-sky-300 tabular-nums">
                  {playerAlive}
                </span>
              </div>
              <div className="h-8 w-px bg-slate-800" />
              <div className="flex flex-col items-end">
                <span className="text-xs text-slate-400">Quân Địch</span>
                <span className="font-mono text-xl font-semibold text-rose-300 tabular-nums">
                  {enemyAlive}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400 border-t border-slate-800/80 pt-2">
              <span>Điểm chiến lợi phẩm</span>
              <span className="font-mono tabular-nums">
                <strong className="text-sky-300">{scores.player}</strong>
                <span className="mx-1.5 text-slate-600">·</span>
                <strong className="text-rose-300">{scores.enemy}</strong>
              </span>
            </div>

            {/* Opponent Switch */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/70">
              <button
                type="button"
                onClick={() => onToggleOpponent('ai')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                  opponent === 'ai'
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>Đấu AI</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleOpponent('local')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                  opponent === 'local'
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>2 Người</span>
              </button>
            </div>
          </>
        )}

        {/* Active tactical warning (Check or threatened units list) */}
        {inCheckSide && (
          <div className="px-3 py-2 rounded-lg bg-red-950/75 border border-red-400/75 text-xs font-semibold text-red-100 flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              {inCheckSide === 'enemy'
                ? 'Chiếu Tư lệnh địch!'
                : 'Cảnh báo: Tư lệnh ta đang bị chiếu!'}
            </span>
          </div>
        )}

        {threatMap.size > 0 && (
          <div className="rounded-lg bg-orange-950/45 border border-orange-500/60 p-3 flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-200">
              <AlertTriangle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span>Quân đang bị đe dọa ({threatMap.size})</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {Array.from(threatMap.entries()).map(([unitId, attackers]) => {
                const target = units.find((u) => u.id === unitId);
                if (!target) return null;
                return (
                  <button
                    key={unitId}
                    type="button"
                    onClick={() => onSelectUnit(unitId)}
                    className="w-full text-left px-2.5 py-1.5 rounded bg-slate-950/60 hover:bg-slate-900 border border-orange-500/30 hover:border-orange-400/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-orange-100">
                        {UNIT_META[target.type].nameVi}
                      </span>
                      <span className="font-mono text-[11px] text-orange-300">
                        {formatCoord(target.col, target.row)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      Ngắm bởi:{' '}
                      {attackers
                        .map(
                          (a) =>
                            `${UNIT_META[a.type].nameVi} (${formatCoord(a.col, a.row)})`
                        )
                        .join(', ')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {lastAction && (
          <div className="pt-2 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between gap-2">
            <span className="truncate">{lastAction.text}</span>
            {lastAction.coord && (
              <span className="font-mono text-slate-300 shrink-0">
                {lastAction.coord}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Selected Unit Inspector */}
      <section className="rounded-xl bg-[#111A24] border border-slate-700/60 p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-400">
            Thông tin quân cờ
          </h3>
          {selectedUnit && (
            <span className="font-mono text-xs text-slate-300">
              {formatCoord(selectedUnit.col, selectedUnit.row)}
            </span>
          )}
        </div>

        {selectedUnit && selectedMeta ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 shrink-0 rounded-lg bg-slate-900/90 border border-slate-700/70 p-1.5 flex items-center justify-center">
                <UnitGlyph
                  type={selectedUnit.type}
                  side={selectedUnit.side}
                  isStealth={selectedUnit.isStealth}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-xl font-bold text-white leading-none truncate">
                    {selectedUnit.isStealth
                      ? 'Máy bay Tàng hình'
                      : selectedMeta.nameVi}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {selectedUnit.side === 'player' ? 'Quân Ta' : 'Quân Địch'} ·{' '}
                  {selectedUnit.isStealth
                    ? 'Anh hùng (Tầm 5 · Vô hiệu Radar AA)'
                    : selectedUnit.isHero
                    ? 'Anh hùng (+1 tầm · Đi/ăn chéo 45°)'
                    : selectedMeta.roleVi}
                </p>
              </div>
            </div>

            {selectedCargo && (
              <div className="text-xs text-amber-300 flex items-center justify-between border-t border-slate-800 pt-2.5">
                <span>Đang cõng / chở</span>
                <span className="font-semibold">
                  {selectedCargo.isStealth
                    ? 'Stealth Jet'
                    : UNIT_META[selectedCargo.type].nameVi}
                </span>
              </div>
            )}

            {selectedUnit.side === activeSide && (
              <div className="flex items-center gap-3 text-[11px] font-mono text-slate-300 border-t border-slate-800 pt-2">
                {selectedUnit.stunnedTurns > 0 ? (
                  <span className="text-amber-300 font-semibold">
                    Đang mất lượt kế (thoát hiểm từ Tàu chiến)
                  </span>
                ) : (
                  <>
                    <span>
                      Di chuyển:{' '}
                      <strong className={selectedUnit.moveLeft > 0 ? 'text-sky-300' : 'text-slate-500'}>
                        {selectedUnit.moveLeft}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Tấn công:{' '}
                      <strong className={selectedUnit.attackLeft > 0 ? 'text-orange-300' : 'text-slate-500'}>
                        {selectedUnit.attackLeft}
                      </strong>
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Engineer Fortification Build Controls */}
            {canOfferBuild && (
              <div className="border-t border-slate-800 pt-2.5 flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                  <Hammer className="w-3.5 h-3.5" />
                  <span>Xây công sự (1 AP)</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['trench', 'wall', 'bridge'] as StructureType[]).map((st) => {
                    const active = buildMode === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onSelectBuildMode(active ? null : st)}
                        className={`px-2 py-1.5 rounded text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-emerald-400 border-emerald-300 text-slate-950'
                            : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-emerald-400/70'
                        }`}
                      >
                        {STRUCTURE_META[st].shortVi}
                      </button>
                    );
                  })}
                </div>
                {buildMode && (
                  <p className="text-[11px] text-emerald-200/90 leading-snug">
                    {STRUCTURE_META[buildMode].desc}
                  </p>
                )}
              </div>
            )}

            <dl className="flex flex-col gap-2 text-xs border-t border-slate-800 pt-2.5">
              <div>
                <dt className="text-slate-500">Di chuyển</dt>
                <dd className="text-slate-200 mt-0.5 leading-snug">
                  {selectedMeta.moveDesc}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Tấn công</dt>
                <dd className="text-slate-200 mt-0.5 leading-snug">
                  {selectedMeta.attackDesc}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Đặc tính</dt>
                <dd className="text-sky-200 mt-0.5 leading-snug">
                  {selectedUnit.isStealth
                    ? 'Bay tầm 5 ô xuyên qua mọi Vùng cấm bay mà không bị bắn rơi.'
                    : selectedUnit.isHero
                    ? 'Quân Anh Hùng: +1 tầm di chuyển/bắn và mở khóa đi/ăn chéo 45°.'
                    : selectedMeta.specialDesc}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="text-sm text-slate-400 leading-relaxed">
            Chạm vào bất kỳ quân cờ nào trên bàn cờ để xem tầm đi, tầm bắn và vùng cấm bay.
          </p>
        )}
      </section>

      {/* Utility actions */}
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onToggleNfzPreview}
          disabled={enemyNfzCount === 0}
          className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
            enemyNfzCount === 0
              ? 'border-slate-800 text-slate-600 cursor-not-allowed'
              : showNfzManual
              ? 'border-red-500/70 bg-red-950/50 text-red-200 cursor-pointer'
              : 'border-slate-700/70 bg-[#111A24] text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer'
          }`}
        >
          <span className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            Xem Vùng cấm bay địch
          </span>
          <span className="font-mono text-[11px]">
            {enemyNfzCount === 0 ? 'Đã mở' : showNfzManual ? 'Đang bật' : 'Tự động'}
          </span>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenRules}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700/70 bg-[#111A24] text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-500 transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            Luật chơi
          </button>
          <button
            type="button"
            onClick={onReset}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700/70 bg-[#111A24] text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-500 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Chơi lại
          </button>
        </div>
      </div>
    </aside>
  );
};
