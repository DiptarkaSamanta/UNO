import type {
  AvatarId,
  BotDifficulty,
  CardColor,
  GameMode,
  GameSpeed,
  GameState,
  PartnerSignalKind,
  PartnerSignalMessage,
  PlayerType,
  TableTheme,
  TargetScore,
} from './types.ts';

export type RoomSeatMode = PlayerType;

export type RoomPresetId =
  | '4_humans'
  | '3_humans_1_bot'
  | '2_humans_2_bots'
  | '2_humans'
  | '1_human_3_bots';

export interface RoomSeatInfo {
  seatIndex: number;
  mode: RoomSeatMode;
  occupied: boolean;
  connected: boolean;
  isHost: boolean;
  name: string;
  avatar: AvatarId;
  difficulty: BotDifficulty;
  team?: 'A' | 'B';
}

export interface RoomMatchSettings {
  gameMode: GameMode;
  playerCount: 2 | 3 | 4;
  allowStacking: boolean;
  targetScore: TargetScore;
  gameSpeed: GameSpeed;
  tableTheme: TableTheme;
}

export interface RoomPublicLobby {
  code: string;
  status: 'LOBBY' | 'IN_GAME';
  hostSeatIndex: number;
  seats: RoomSeatInfo[];
  settings: RoomMatchSettings;
}

export type GameSoundCue =
  | 'click'
  | 'play'
  | 'draw'
  | 'skip'
  | 'reverse'
  | 'uno'
  | 'penalty'
  | 'flipLight'
  | 'flipDark'
  | 'wildSelect'
  | 'actionDraw'
  | 'win';

export type ClientGameAction =
  | { type: 'play_card'; cardId: string }
  | { type: 'draw_card' }
  | { type: 'play_drawn' }
  | { type: 'keep_drawn' }
  | { type: 'select_wild_color'; color: CardColor }
  | { type: 'cancel_wild' }
  | { type: 'select_target'; targetIndex: number }
  | { type: 'cancel_target' }
  | { type: 'flex_choice'; useFlex: boolean }
  | { type: 'cancel_flex' }
  | { type: 'wild4_challenge'; challengeBluff: boolean }
  | { type: 'call_uno' }
  | { type: 'catch_uno'; targetIndex: number }
  | { type: 'sort_hand' }
  | { type: 'signal'; kind: PartnerSignalKind };

export type ClientWsMessage =
  | {
      type: 'room:create';
      hostName: string;
      hostAvatar: AvatarId;
      settings: RoomMatchSettings;
      seatModes: RoomSeatMode[];
      seatDifficulties?: BotDifficulty[];
    }
  | {
      type: 'room:join';
      code: string;
      playerName: string;
      playerAvatar: AvatarId;
      token?: string;
    }
  | {
      type: 'room:rejoin';
      code: string;
      token: string;
    }
  | {
      type: 'room:update_config';
      settings?: Partial<RoomMatchSettings>;
      seatMode?: { seatIndex: number; mode: RoomSeatMode; difficulty?: BotDifficulty };
      fillEmptyWithBots?: boolean;
    }
  | {
      type: 'room:update_me';
      name?: string;
      avatar?: AvatarId;
    }
  | {
      type: 'room:switch_seat';
      targetSeatIndex: number;
    }
  | {
      type: 'room:start_game';
    }
  | {
      type: 'room:next_round';
    }
  | {
      type: 'room:new_match';
    }
  | {
      type: 'room:return_to_lobby';
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'game:action';
      action: ClientGameAction;
    };

export type ServerWsMessage =
  | {
      type: 'room:joined';
      code: string;
      token: string;
      mySeatIndex: number;
      lobby: RoomPublicLobby;
      gameState: GameState | null;
    }
  | {
      type: 'room:state';
      lobby: RoomPublicLobby;
      gameState: GameState | null;
      mySeatIndex: number;
      sounds?: GameSoundCue[];
    }
  | {
      type: 'room:signal';
      signal: PartnerSignalMessage;
    }
  | {
      type: 'room:error';
      message: string;
      fatal?: boolean;
    }
  | {
      type: 'room:left';
    };
