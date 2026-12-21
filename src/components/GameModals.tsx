import React from 'react';
import { Trophy, Play, RotateCcw, X, Swords, AlertTriangle } from 'lucide-react';
import { Coord, GameMode, UNIT_META, UnitType } from '../game/types';
import { formatCoord } from '../game/rules';
import { UnitGlyph } from './UnitSprite';

interface TitleOverlayProps {
  skirmishUnlocked: boolean;
  onStartTutorial: () => void;
  onStartSkirmish: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  skirmishUnlocked,
  onStartTutorial,
  onStartSkirmish,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-[#080E16]/88 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-[#111A24] border border-slate-700/80 shadow-[0_30px_90px_rgba(0,0,0,0.8)] p-7 sm:p-9">
        <p className="font-mono text-xs text-sky-400 tracking-wide mb-2">
          Chiến thuật theo lượt · Lưới 7×8 · 6 binh chủng
        </p>
        <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-white leading-none">
          Cờ Tư Lệnh
        </h1>
        <p className="mt-1 font-display text-2xl font-semibold text-slate-400">
          Tactical Mini
        </p>

        <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
          Trải nghiệm 3 cơ chế cốt lõi qua màn giải đố 3 lượt: dùng Công binh cõng Pháo binh qua sông sâu, bắn phá Pháo cao xạ để mở Vùng cấm bay, và tung Máy bay chiếu Tư lệnh hóa Tàng hình.
        </p>

        {/* Unit strip preview */}
        <div className="mt-6 grid grid-cols-6 gap-2 py-3 border-y border-slate-800">
          {(
            ['commander', 'engineer', 'artillery', 'anti_air', 'warship', 'jet'] as UnitType[]
          ).map((u) => (
            <div key={u} className="flex flex-col items-center gap-1.5">
              <div className="w-10 h-10 sm:w-11 sm:h-11">
                <UnitGlyph type={u} side="player" />
              </div>
              <span className="text-[10px] text-slate-400 text-center leading-tight">
                {UNIT_META[u].nameVi}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={onStartTutorial}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Bắt đầu Hướng dẫn (3 lượt)</span>
          </button>
          {skirmishUnlocked && (
            <button
              type="button"
              onClick={onStartSkirmish}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-slate-600 hover:border-slate-400 text-slate-100 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-4 h-4" />
              <span>Chơi Skirmish</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface VictoryModalProps {
  mode: GameMode;
  victory: boolean;
  scores?: { player: number; enemy: number };
  onPlaySkirmish: () => void;
  onReplay: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  mode,
  victory,
  scores,
  onPlaySkirmish,
  onReplay,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-[#080E16]/82 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#111A24] border border-slate-600/80 shadow-[0_30px_90px_rgba(0,0,0,0.85)] p-8 text-center">
        <div
          className={`mx-auto w-14 h-14 rounded-full flex items-center justify-center mb-4 ${
            victory
              ? 'bg-cyan-500/20 border border-cyan-400/70 text-cyan-300'
              : 'bg-rose-500/20 border border-rose-400/70 text-rose-300'
          }`}
        >
          <Trophy className="w-7 h-7" />
        </div>

        <h2 className="font-display text-5xl font-bold tracking-tight text-white">
          {victory ? 'VICTORY!' : 'THẤT BẠI'}
        </h2>
        <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
          {victory
            ? mode === 'tutorial'
              ? 'Máy bay đã hóa Tàng hình (Stealth Jet) và chiếu Tư lệnh địch! Chế độ Skirmish đầy đủ quân số đã được mở khóa.'
              : 'Tư lệnh địch đã bị đánh bại. Chiến thuật hợp đồng tác chiến hoàn hảo!'
            : 'Tư lệnh ta đã thất thủ. Hãy thử lại và tận dụng vùng cấm bay để bảo vệ chỉ huy.'}
        </p>

        {/* Final capture score breakdown in Skirmish */}
        {mode === 'skirmish' && scores && (
          <div className="my-5 py-3 px-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-around text-center">
            <div>
              <div className="text-[11px] text-slate-400">Điểm Quân Ta</div>
              <div className="font-mono text-2xl font-bold text-sky-300 tabular-nums">
                {scores.player}
              </div>
            </div>
            <div className="h-8 w-px bg-slate-800" />
            <div>
              <div className="text-[11px] text-slate-400">Điểm Quân Địch</div>
              <div className="font-mono text-2xl font-bold text-rose-300 tabular-nums">
                {scores.enemy}
              </div>
            </div>
          </div>
        )}

        {/* Stealth Jet preview in tutorial victory */}
        {victory && mode === 'tutorial' && (
          <div className="my-5 py-3 px-4 rounded-xl bg-slate-950/90 border border-cyan-500/40 flex items-center justify-center gap-3">
            <div className="w-12 h-12 stealth-glow">
              <UnitGlyph type="jet" side="player" isStealth />
            </div>
            <div className="text-left">
              <div className="font-mono text-xs font-bold text-cyan-300">
                HERO PROMOTED: STEALTH
              </div>
              <div className="text-xs text-slate-400">
                Bỏ qua mọi Vùng cấm bay trong Skirmish
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {victory && mode === 'tutorial' ? (
            <button
              type="button"
              onClick={onPlaySkirmish}
              className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-4 h-4" />
              <span>Vào chế độ Skirmish</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onReplay}
            className={`w-full flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap ${
              victory && mode === 'tutorial'
                ? 'border border-slate-600 hover:border-slate-400 text-slate-200'
                : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{mode === 'tutorial' ? 'Chơi lại Hướng dẫn' : 'Chơi lại trận mới'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface RulesModalProps {
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  const unitList: UnitType[] = [
    'commander',
    'engineer',
    'artillery',
    'anti_air',
    'warship',
    'jet',
  ];
  return (
    <div
      className="fixed inset-0 z-50 bg-[#080E16]/82 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[#111A24] border border-slate-700/80 shadow-[0_30px_90px_rgba(0,0,0,0.85)] p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <h2 className="font-display text-3xl font-bold text-white">
            Luật chơi 6 binh chủng
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
          {unitList.map((type) => {
            const meta = UNIT_META[type];
            return (
              <div key={type} className="flex items-start gap-3">
                <div className="w-11 h-11 shrink-0 rounded-lg bg-slate-900 border border-slate-700/70 p-1">
                  <UnitGlyph type={type} side="player" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {meta.nameVi}
                    <span className="ml-1.5 text-xs font-normal text-slate-500">
                      {meta.nameEn}
                    </span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                    {meta.moveDesc}. {meta.attackDesc}.
                  </p>
                  <p className="mt-0.5 text-xs text-sky-300/90 leading-relaxed">
                    {meta.specialDesc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400 space-y-1.5">
          <p>
            <strong className="text-slate-200">Hành động (AP):</strong> Mỗi phe có 3 AP/lượt. <span className="font-mono text-amber-300">[STACK]</span> / <span className="font-mono text-amber-300">[UNSTACK]</span> tốn <strong>0 AP</strong> khi đứng yên hoặc <strong>1 AP</strong> khi di chuyển gộp.
          </p>
          <p>
            <strong className="text-slate-200">Chết cụm (Stack Loss):</strong> Công binh bị tiêu diệt sẽ mất cả quân đang cõng. Riêng Tàu chiến chìm khi chở Máy bay thì Máy bay thoát hiểm nhưng mất lượt kế.
          </p>
          <p>
            <strong className="text-slate-200">Quân Anh Hùng (★):</strong> Bất kỳ binh chủng nào chiếu trực tiếp Tư lệnh địch đều thăng cấp Anh Hùng (<span className="font-mono text-amber-300">+1 tầm hoạt động &amp; đi/ăn chéo 45°</span>). Riêng Máy bay hóa <span className="font-mono text-cyan-300">STEALTH</span> (tầm 5 ô) xuyên qua mọi NoFlyZone.
          </p>
          <p>
            <strong className="text-slate-200">Điểm chiến lợi phẩm:</strong> Tư lệnh 100 · Máy bay 30 · Tàu chiến 25 · Pháo binh / Cao xạ 20 · Công binh 15 (<span className="font-mono text-amber-300">+10</span> nếu là quân Anh Hùng).
          </p>
        </div>
      </div>
    </div>
  );
};

interface DangerFlightModalProps {
  hitCells: Coord[];
  allowProceed: boolean;
  onAbort: () => void;
  onProceed: () => void;
}

export const DangerFlightModal: React.FC<DangerFlightModalProps> = ({
  hitCells,
  allowProceed,
  onAbort,
  onProceed,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#080E16]/82 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onAbort}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-[#111A24] border-2 border-red-500/80 shadow-[0_28px_80px_rgba(239,68,68,0.35)] p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto w-12 h-12 rounded-full bg-red-500/20 border border-red-400 text-red-300 flex items-center justify-center mb-3">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="font-display text-3xl font-bold tracking-wide text-red-200">
          DANGER: SHOT DOWN
        </h3>
        <p className="mt-2 text-sm text-slate-300 leading-relaxed">
          Quỹ đạo bay (Supercover Raycast) cắt ngang <strong>NoFlyZone</strong> tại{' '}
          <span className="font-mono text-red-300 font-semibold">
            {hitCells.map((c) => formatCoord(c.col, c.row)).join(', ')}
          </span>
          . Máy bay sẽ bị bắn rơi nếu xuất kích!
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            autoFocus
            onClick={onAbort}
            className="w-full py-2.5 px-4 rounded-lg bg-slate-100 hover:bg-white text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            Abort (Hủy bỏ)
          </button>
          {allowProceed ? (
            <button
              type="button"
              onClick={onProceed}
              className="w-full py-2 px-4 rounded-lg border border-red-500/60 hover:bg-red-950/60 text-red-300 font-medium text-xs transition-colors cursor-pointer"
            >
              Vẫn bay (Chấp nhận bị bắn rơi)
            </button>
          ) : (
            <p className="text-xs text-slate-500 pt-1">
              Trong màn Hướng dẫn, hãy phá Pháo cao xạ trước khi xuất kích.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
