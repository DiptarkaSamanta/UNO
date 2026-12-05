import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientGameAction,
  ClientWsMessage,
  GameSoundCue,
  RoomMatchSettings,
  RoomPublicLobby,
  RoomSeatMode,
  ServerWsMessage,
} from './multiplayerTypes.ts';
import type {
  AvatarId,
  BotDifficulty,
  GameState,
  PartnerSignalMessage,
} from './types.ts';

const SESSION_CODE_KEY = 'uno_online_room_code';
const SESSION_TOKEN_KEY = 'uno_online_room_token';

interface UseMultiplayerRoomOptions {
  onSounds?: (sounds: GameSoundCue[]) => void;
  onPartnerSignal?: (signal: PartnerSignalMessage) => void;
}

export function useMultiplayerRoom({ onSounds, onPartnerSignal }: UseMultiplayerRoomOptions) {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [roomLobby, setRoomLobby] = useState<RoomPublicLobby | null>(null);
  const [roomGameState, setRoomGameState] = useState<GameState | null>(null);
  const [mySeatIndex, setMySeatIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [initialInviteCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').trim().toUpperCase().slice(0, 6);
  });

  const wsRef = useRef<WebSocket | null>(null);
  const outgoingQueueRef = useRef<ClientWsMessage[]>([]);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const intentionallyClosedRef = useRef(false);
  const didOpenRef = useRef(false);
  const onSoundsRef = useRef(onSounds);
  const onPartnerSignalRef = useRef(onPartnerSignal);
  onSoundsRef.current = onSounds;
  onPartnerSignalRef.current = onPartnerSignal;

  const clearStoredSession = useCallback(() => {
    try {
      sessionStorage.removeItem(SESSION_CODE_KEY);
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
  }, []);

  const connectSocket = useCallback(() => {
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    intentionallyClosedRef.current = false;
    didOpenRef.current = false;
    setConnecting(true);

    const configuredWsUrl = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = configuredWsUrl || `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      didOpenRef.current = true;
      setConnected(true);
      setConnecting(false);
      reconnectAttemptRef.current = 0;

      // Flush any queued messages (e.g. initial room:create or room:join)
      if (outgoingQueueRef.current.length > 0) {
        const queued = [...outgoingQueueRef.current];
        outgoingQueueRef.current = [];
        for (const msg of queued) {
          ws.send(JSON.stringify(msg));
        }
      } else {
        // Attempt automatic rejoin if we had an active room session
        try {
          const savedCode = sessionStorage.getItem(SESSION_CODE_KEY);
          const savedToken = sessionStorage.getItem(SESSION_TOKEN_KEY);
          if (savedCode && savedToken) {
            ws.send(
              JSON.stringify({
                type: 'room:rejoin',
                code: savedCode,
                token: savedToken,
              } satisfies ClientWsMessage)
            );
          }
        } catch {
          // ignore
        }
      }
    };

    ws.onmessage = (event) => {
      let msg: ServerWsMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerWsMessage;
      } catch {
        return;
      }

      if (msg.type === 'room:joined') {
        setError(null);
        setRoomLobby(msg.lobby);
        setRoomGameState(msg.gameState);
        setMySeatIndex(msg.mySeatIndex);
        try {
          sessionStorage.setItem(SESSION_CODE_KEY, msg.code);
          sessionStorage.setItem(SESSION_TOKEN_KEY, msg.token);
        } catch {
          // ignore
        }
      } else if (msg.type === 'room:state') {
        setRoomLobby(msg.lobby);
        setRoomGameState(msg.gameState);
        setMySeatIndex(msg.mySeatIndex);
        if (msg.sounds && msg.sounds.length > 0) {
          onSoundsRef.current?.(msg.sounds);
        }
      } else if (msg.type === 'room:signal') {
        onPartnerSignalRef.current?.(msg.signal);
      } else if (msg.type === 'room:error') {
        setError(msg.message);
        if (msg.fatal) {
          clearStoredSession();
          setRoomLobby(null);
          setRoomGameState(null);
          setMySeatIndex(null);
        }
      } else if (msg.type === 'room:left') {
        clearStoredSession();
        setRoomLobby(null);
        setRoomGameState(null);
        setMySeatIndex(null);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      setConnecting(false);
      wsRef.current = null;

      if (intentionallyClosedRef.current) return;

      if (!didOpenRef.current && outgoingQueueRef.current.length > 0) {
        outgoingQueueRef.current = [];
        const isStaticPages = window.location.hostname.endsWith('github.io') && !configuredWsUrl;
        setError(
          isStaticPages
            ? 'Online Rooms require the Node.js WebSocket server (npm start). GitHub Pages only hosts Solo & Pass-and-Play unless VITE_WS_URL points to a deployed backend.'
            : 'Could not reach the multiplayer server. Make sure the Node server is running and try again.'
        );
        return;
      }

      let hasSavedRoom = false;
      try {
        hasSavedRoom = Boolean(
          sessionStorage.getItem(SESSION_CODE_KEY) && sessionStorage.getItem(SESSION_TOKEN_KEY)
        );
      } catch {
        hasSavedRoom = false;
      }

      if (hasSavedRoom) {
        const wait = Math.min(4000, 600 * Math.pow(1.6, reconnectAttemptRef.current));
        reconnectAttemptRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(() => {
          connectSocket();
        }, wait);
      }
    };

    ws.onerror = () => {
      // Handled via onclose
    };
  }, [clearStoredSession]);

  // Auto-rejoin if a room session was active (or connect immediately when an invite link is opened)
  useEffect(() => {
    let shouldPreconnect = Boolean(initialInviteCode);
    try {
      if (sessionStorage.getItem(SESSION_CODE_KEY) && sessionStorage.getItem(SESSION_TOKEN_KEY)) {
        shouldPreconnect = true;
      }
    } catch {
      // ignore
    }
    if (shouldPreconnect) {
      connectSocket();
    }
    return () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        intentionallyClosedRef.current = true;
        wsRef.current.close();
      }
    };
  }, [connectSocket, initialInviteCode]);

  const sendMessage = useCallback(
    (msg: ClientWsMessage) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
        return;
      }
      outgoingQueueRef.current.push(msg);
      connectSocket();
    },
    [connectSocket]
  );

  const createRoom = useCallback(
    (
      hostName: string,
      hostAvatar: AvatarId,
      settings: RoomMatchSettings,
      seatModes: RoomSeatMode[],
      seatDifficulties?: BotDifficulty[]
    ) => {
      setError(null);
      sendMessage({
        type: 'room:create',
        hostName,
        hostAvatar,
        settings,
        seatModes,
        seatDifficulties,
      });
    },
    [sendMessage]
  );

  const joinRoom = useCallback(
    (code: string, playerName: string, playerAvatar: AvatarId) => {
      setError(null);
      let existingToken: string | undefined;
      try {
        const savedCode = sessionStorage.getItem(SESSION_CODE_KEY);
        if (savedCode === code.trim().toUpperCase()) {
          existingToken = sessionStorage.getItem(SESSION_TOKEN_KEY) ?? undefined;
        }
      } catch {
        // ignore
      }
      sendMessage({
        type: 'room:join',
        code,
        playerName,
        playerAvatar,
        token: existingToken,
      });
    },
    [sendMessage]
  );

  const updateConfig = useCallback(
    (patch: {
      settings?: Partial<RoomMatchSettings>;
      seatMode?: { seatIndex: number; mode: RoomSeatMode; difficulty?: BotDifficulty };
      fillEmptyWithBots?: boolean;
    }) => {
      sendMessage({ type: 'room:update_config', ...patch });
    },
    [sendMessage]
  );

  const updateMe = useCallback(
    (patch: { name?: string; avatar?: AvatarId }) => {
      sendMessage({ type: 'room:update_me', ...patch });
    },
    [sendMessage]
  );

  const switchSeat = useCallback(
    (targetSeatIndex: number) => {
      sendMessage({ type: 'room:switch_seat', targetSeatIndex });
    },
    [sendMessage]
  );

  const startGame = useCallback(() => {
    setError(null);
    sendMessage({ type: 'room:start_game' });
  }, [sendMessage]);

  const nextRound = useCallback(() => {
    sendMessage({ type: 'room:next_round' });
  }, [sendMessage]);

  const newMatch = useCallback(() => {
    sendMessage({ type: 'room:new_match' });
  }, [sendMessage]);

  const returnToLobby = useCallback(() => {
    sendMessage({ type: 'room:return_to_lobby' });
  }, [sendMessage]);

  const leaveRoom = useCallback(() => {
    clearStoredSession();
    setError(null);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:leave' } satisfies ClientWsMessage));
    }
    setRoomLobby(null);
    setRoomGameState(null);
    setMySeatIndex(null);
  }, [clearStoredSession]);

  const sendGameAction = useCallback(
    (action: ClientGameAction) => {
      sendMessage({ type: 'game:action', action });
    },
    [sendMessage]
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    connected,
    connecting,
    roomLobby,
    roomGameState,
    mySeatIndex,
    error,
    initialInviteCode,
    clearError,
    createRoom,
    joinRoom,
    updateConfig,
    updateMe,
    switchSeat,
    startGame,
    nextRound,
    newMatch,
    returnToLobby,
    leaveRoom,
    sendGameAction,
  };
}
