export type Side = 'player' | 'enemy';

export type UnitType =
  | 'commander'
  | 'engineer'
  | 'artillery'
  | 'anti_air'
  | 'warship'
  | 'jet';

export type TerrainType = 'land' | 'river' | 'sea';

export type StructureType = 'trench' | 'wall' | 'bridge';

export interface Structure {
  id: string;
  type: StructureType;
  side: Side;
  col: number;
  row: number;
  hp: number;
  maxHp: number;
}

export interface StructureMeta {
  type: StructureType;
  nameVi: string;
  shortVi: string;
  maxHp: number;
  costAp: number;
  desc: string;
}

export const STRUCTURE_META: Record<StructureType, StructureMeta> = {
  trench: {
    type: 'trench',
    nameVi: 'Hầm hào',
    shortVi: 'Hầm',
    maxHp: 2,
    costAp: 1,
    desc: 'Xây trên đất liền: chắn đòn cho quân đứng bên trong (chịu 2 lần trúng đạn).',
  },
  wall: {
    type: 'wall',
    nameVi: 'Tường bao',
    shortVi: 'Tường',
    maxHp: 2,
    costAp: 1,
    desc: 'Xây ở ô đất trống kề cạnh: chặn di chuyển bộ binh & cản đường đạn Pháo binh.',
  },
  bridge: {
    type: 'bridge',
    nameVi: 'Cầu phao',
    shortVi: 'Cầu',
    maxHp: 2,
    costAp: 1,
    desc: 'Bắc qua ô sông sâu kề cạnh: giúp Pháo binh, Tư lệnh, Cao xạ tự đi qua sông.',
  },
};

export type GameMode = 'tutorial' | 'skirmish';

export type SkirmishOpponent = 'ai' | 'local';

export type GamePhase =
  | 'TITLE'
  | 'PLAYING'
  | 'PROMOTING'
  | 'VICTORY'
  | 'DEFEAT';

export type TutorialStep =
  | 'TURN1_STACK'
  | 'TURN1_CROSS'
  | 'TURN2_UNSTACK'
  | 'TURN2_FIRE'
  | 'TURN3_SORTIE'
  | 'COMPLETE';

export interface Coord {
  col: number; // 0..6 (A..G)
  row: number; // 0..7 (8..1 top to bottom)
}

export interface Unit {
  id: string;
  side: Side;
  type: UnitType;
  col: number;
  row: number;
  /** If carried inside an Engineer (cargo) or embarked on a Warship deck */
  carriedBy: string | null;
  /** True once this Jet delivers a Check to the enemy Commander */
  isStealth: boolean;
  /** True once ANY unit delivers a direct Check to the enemy Commander (+1 range & diagonal 45 deg) */
  isHero: boolean;
  /** Remaining moves this turn */
  moveLeft: number;
  /** Remaining attacks this turn */
  attackLeft: number;
  /** If > 0, unit cannot act this turn (e.g. Jet ejected when Warship sunk) */
  stunnedTurns: number;
}

export interface MoveOption {
  col: number;
  row: number;
  kind: 'move' | 'capture' | 'stack' | 'dock';
  targetUnitId?: string;
  /** Supercover / grid raycast coordinates along the flight line */
  path: Coord[];
  /** True if raycast touches an enemy NoFlyZone (intermediate or destination) */
  hitsNfz: boolean;
  /** First NFZ cell hit along the raycast */
  nfzHitCoord?: Coord;
  /** True if moving here puts enemy Commander in Check */
  givesCheck: boolean;
}

export interface AttackOption {
  col: number;
  row: number;
  targetUnitId?: string;
  targetStructureId?: string;
  kind: 'ranged';
}

export interface PendingStack {
  moverId: string;
  targetId: string;
  col: number;
  row: number;
}

export interface PendingDangerMove {
  unitId: string;
  toCol: number;
  toRow: number;
  hitCells: Coord[];
  allowProceed: boolean;
}

export interface VisualEffect {
  id: string;
  kind:
    | 'pontoon'
    | 'shell'
    | 'explosion'
    | 'nfz_clear'
    | 'flak_intercept'
    | 'jet_trail'
    | 'hero_flash';
  from?: Coord;
  to: Coord;
  createdAt: number;
  duration: number;
}

export interface LastActionLog {
  text: string;
  side: Side;
  coord?: string;
}

export interface UnitMeta {
  type: UnitType;
  nameVi: string;
  nameEn: string;
  roleVi: string;
  moveDesc: string;
  attackDesc: string;
  specialDesc: string;
}

export const BOARD_COLS = 7;
export const BOARD_ROWS = 8;
export const RIVER_ROW = 3; // y = 3 (Label "5" - DEEP_WATER)
export const SEA_COL = 6; // x = 6 (Label "G" - SEA)
export const MAX_AP_PER_TURN = 3;
export const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;

/** Point values for captured units & Hero bonus (inspired by official Cờ Tư Lệnh scoring) */
export const UNIT_POINTS: Record<UnitType, number> = {
  commander: 100,
  jet: 30,
  warship: 25,
  artillery: 20,
  anti_air: 20,
  engineer: 15,
};
export const HERO_BONUS_POINTS = 10;

export const UNIT_META: Record<UnitType, UnitMeta> = {
  commander: {
    type: 'commander',
    nameVi: 'Tư lệnh',
    nameEn: 'Commander',
    roleVi: 'Chỉ huy tối cao',
    moveDesc: 'Đi 1 ô (4 hướng) trên đất liền',
    attackDesc: 'Ăn quân kề cạnh 1 ô (4 hướng)',
    specialDesc: 'Mất Tư lệnh là thua trận',
  },
  engineer: {
    type: 'engineer',
    nameVi: 'Công binh',
    nameEn: 'Engineer',
    roleVi: 'Cầu phao & Cõng quân',
    moveDesc: 'Đi 1–2 ô (4 hướng), qua DEEP_WATER được',
    attackDesc: 'Cận chiến 1 ô (4 hướng)',
    specialDesc: 'Cõng quân qua sông (Chết cụm nếu bị diệt) · Xây Hầm hào, Tường bao, Cầu phao (1 AP)',
  },
  artillery: {
    type: 'artillery',
    nameVi: 'Pháo binh',
    nameEn: 'Artillery',
    roleVi: 'Hỏa lực tầm xa',
    moveDesc: 'Đi 1 ô (4 hướng) trên đất liền (không qua sông)',
    attackDesc: 'Đứng yên bắn thẳng tầm 2–4 ô, vượt tối đa 1 chướng ngại',
    specialDesc: 'Cần Công binh cõng để vượt DEEP_WATER',
  },
  anti_air: {
    type: 'anti_air',
    nameVi: 'Pháo cao xạ',
    nameEn: 'Anti-Air',
    roleVi: 'Lưới lửa phòng không',
    moveDesc: 'Đi 1 ô (4 hướng) trên đất liền',
    attackDesc: 'Tự động bắn rơi Máy bay địch cắt NoFlyZone',
    specialDesc: 'Tạo NoFlyZone bán kính Chebyshev = 1 (8 ô quanh nó)',
  },
  warship: {
    type: 'warship',
    nameVi: 'Tàu chiến',
    nameEn: 'Warship',
    roleVi: 'Bệ phóng trên biển',
    moveDesc: 'Di chuyển dọc cột SEA tối đa 2 ô (cột G)',
    attackDesc: 'Bắn vào bờ / biển tầm 1–3 ô (4 hướng)',
    specialDesc: 'Chở tối đa 1 Máy bay (tàu di chuyển thì máy bay không cất cánh cùng lượt)',
  },
  jet: {
    type: 'jet',
    nameVi: 'Máy bay',
    nameEn: 'Jet',
    roleVi: 'Đột kích đường không',
    moveDesc: 'Bay tối đa 4 ô (8 hướng), xuyên địa hình',
    attackDesc: 'Bỏ bom tại chỗ (tầm 4 ô, không cần hạ cánh) hoặc bay vào ăn quân',
    specialDesc: 'Chiếu Tư lệnh → hóa Stealth Jet (tầm 5 ô, xuyên mọi NoFlyZone)',
  },
};
