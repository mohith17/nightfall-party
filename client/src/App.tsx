import { useEffect, useState } from 'react';
import { useRoomSync } from './socket/useRoomSync';
import { useVoiceRoom } from './voice/useVoiceRoom';
import { useSystemAudioCue } from './audio/useSystemAudioCue';
import { HomePage } from './pages/HomePage';
import { LobbyView } from './components/lobby/LobbyView';
import { MafiaBoard } from './components/games/mafia/MafiaBoard';
import { UndercoverBoard } from './components/games/undercover/UndercoverBoard';
import { VoiceDock } from './components/voice/VoiceDock';
import { FaceOffCamStrip } from './components/voice/FaceOffCamStrip';
import { ChatAndPollDrawer } from './components/chat/ChatAndPollDrawer';
import { PartyOverlay } from './components/party/PartyOverlay';

const THEME_VARS: Record<string, Record<string, string>> = {
  'midnight-slate': {
    '--bg-page': '#0b1120',
    '--bg-card': '#151f32',
    '--bg-pill': '#1e293b',
    '--text-primary': '#f8fafc',
    '--text-muted': '#94a3b8',
    '--border-subtle': 'rgba(148, 163, 184, 0.22)',
    '--accent': '#818cf8',
    '--accent-soft': 'rgba(129, 140, 248, 0.18)',
  },
  'burgundy-noir': {
    '--bg-page': '#1a0a10',
    '--bg-card': '#29111b',
    '--bg-pill': '#381725',
    '--text-primary': '#fdf2f8',
    '--text-muted': '#f9a8d4',
    '--border-subtle': 'rgba(244, 114, 182, 0.24)',
    '--accent': '#fb7185',
    '--accent-soft': 'rgba(251, 113, 133, 0.18)',
  },
};

export function App() {
  const { payload, myId, error } = useRoomSync();
  const [exitedRoomCode, setExitedRoomCode] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [vibeTrayOpen, setVibeTrayOpen] = useState(false);
  const [chaosModalOpen, setChaosModalOpen] = useState(false);
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);

  // Clear exitedRoomCode once server drops the old room or user joins a different room
  useEffect(() => {
    if (!payload) {
      setExitedRoomCode(null);
    } else if (exitedRoomCode && payload.room.code !== exitedRoomCode) {
      setExitedRoomCode(null);
    }
  }, [payload, exitedRoomCode]);

  const activePayload =
    payload && payload.room.code !== exitedRoomCode ? payload : null;

  // Apply Pastel / Burgundy / Midnight CSS theme variables directly
  const activeTheme = activePayload?.room.theme ?? 'pastel-cream';
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = activeTheme;

    const allKeys = [
      '--bg-page',
      '--bg-card',
      '--bg-pill',
      '--text-primary',
      '--text-muted',
      '--border-subtle',
      '--accent',
      '--accent-soft',
    ];
    const overrides = THEME_VARS[activeTheme];
    if (overrides) {
      for (const [k, v] of Object.entries(overrides)) {
        root.style.setProperty(k, v);
      }
      document.body.style.background = overrides['--bg-page'];
      document.body.style.color = overrides['--text-primary'];
    } else {
      for (const k of allKeys) {
        root.style.removeProperty(k);
      }
      document.body.style.background = '';
      document.body.style.color = '';
    }
  }, [activeTheme]);

  const inRoom = Boolean(activePayload?.room);
  const chatCount = activePayload?.chat.length ?? 0;

  useEffect(() => {
    if (chatOpen) setLastSeenChatCount(chatCount);
  }, [chatOpen, chatCount]);

  const unreadChatCount = chatOpen ? 0 : Math.max(0, chatCount - lastSeenChatCount);

  const phaseName = activePayload?.phase?.phaseName ?? 'LOBBY';
  const isNightPhase = Boolean(
    activePayload?.room.status === 'IN_GAME' && phaseName.startsWith('NIGHT_')
  );

  const myPermissions = activePayload?.phase?.voiceMatrix[myId];
  const isDeafenedByPhase = Boolean(
    activePayload?.room.status === 'IN_GAME' &&
      myPermissions &&
      myPermissions.canSpeakTo.length === 0
  );

  const allowedSpeakerIds = activePayload
    ? activePayload.room.status === 'IN_GAME' && myPermissions
      ? myPermissions.canHearFrom
      : activePayload.room.players.map((p) => p.id)
    : [];

  const voice = useVoiceRoom(
    inRoom,
    activePayload?.room.code ?? '',
    myId,
    allowedSpeakerIds,
    isDeafenedByPhase,
    isNightPhase
  );

  useSystemAudioCue(
    activePayload?.phase?.audioCue,
    activePayload?.room.conductorMode === 'SYSTEM'
  );

  const partyState = activePayload?.party ?? {
    susVotes: {},
    ghostOmenVotes: {},
    ghostHauntUsed: false,
  };

  const chaosState = activePayload?.chaos ?? {
    activeMutator: 'NONE' as const,
    spotlightPlayerId: null,
    spotlightEndsAt: null,
    anonWhisperUsedBy: [],
  };

  let hotSeatPlayerId: string | null = null;
  let maxSus = 0;
  if (activePayload && phaseName.startsWith('DAY')) {
    for (const p of activePayload.room.players) {
      const count = partyState.susVotes[p.id]?.length ?? 0;
      if (count > maxSus) {
        maxSus = count;
        hotSeatPlayerId = p.id;
      }
    }
  }

  const gameViewObj = (activePayload?.gameView ?? {}) as { myRole?: string; isAlive?: boolean };

  return (
    <>
      {error && (
        <div
          className="bloomm-pill"
          style={{ position: 'fixed', top: 16, right: 16, background: 'var(--accent)', color: '#fff', zIndex: 70 }}
        >
          {error}
        </div>
      )}

      {!activePayload ? (
        <HomePage />
      ) : (
        <div style={{ paddingBottom: 'calc(138px + env(safe-area-inset-bottom))' }}>
          <FaceOffCamStrip
            players={activePayload.room.players}
            myId={myId}
            videoTrackMap={voice.videoTrackMap}
            speakingIds={voice.speakingIds}
            hotSeatPlayerId={hotSeatPlayerId}
            isNightPhase={isNightPhase}
          />

          {activePayload.room.status === 'IN_GAME' && activePayload.phase ? (
            activePayload.room.gameId === 'undercover' ? (
              <UndercoverBoard
                room={activePayload.room}
                phase={activePayload.phase}
                gameView={activePayload.gameView}
                myId={myId}
              />
            ) : (
              <MafiaBoard
                room={activePayload.room}
                phase={activePayload.phase}
                gameView={activePayload.gameView}
                myId={myId}
              />
            )
          ) : (
            <LobbyView
              room={activePayload.room}
              myId={myId}
              mySpeaking={voice.isSpeaking}
              activeMutator={chaosState.activeMutator}
              onOpenChaosModal={() => setChaosModalOpen(true)}
              onExitRoom={() => {
                setChatOpen(false);
                setVibeTrayOpen(false);
                setChaosModalOpen(false);
                setExitedRoomCode(activePayload.room.code);
              }}
            />
          )}

          <PartyOverlay
            gameId={activePayload.room.gameId}
            players={activePayload.room.players}
            myId={myId}
            isInGame={activePayload.room.status === 'IN_GAME'}
            phaseName={phaseName}
            myRole={gameViewObj.myRole ?? 'CIVILIAN'}
            isAlive={gameViewObj.isAlive ?? true}
            isGhost={Boolean(myPermissions?.isGhostChannel)}
            party={partyState}
            chaos={chaosState}
            chaosModalOpen={chaosModalOpen}
            onCloseChaosModal={() => setChaosModalOpen(false)}
            vibeTrayOpen={vibeTrayOpen}
            onCloseVibeTray={() => setVibeTrayOpen(false)}
          />

          <VoiceDock
            roomCode={activePayload.room.code}
            isLobby={activePayload.room.status === 'LOBBY'}
            players={activePayload.room.players}
            myId={myId}
            connectedVoiceIds={voice.connectedVoiceIds}
            speakingIds={voice.speakingIds}
            phaseLabel={activePayload.phase ? activePayload.phase.phaseName.replaceAll('_', ' ') : 'LOBBY VOICE'}
            isDeafenedByPhase={isDeafenedByPhase}
            isNightPhase={isNightPhase}
            isMuted={voice.isMuted}
            isCamOn={voice.isCamOn}
            isSpeaking={voice.isSpeaking}
            voiceNote={voice.voiceNote}
            sfuConnected={voice.sfuConnected}
            isReconnectingVoice={voice.isReconnectingVoice}
            isTestingAudio={voice.isTestingAudio}
            unreadChatCount={unreadChatCount}
            chatOpen={chatOpen}
            vibesOpen={vibeTrayOpen}
            onToggleMute={voice.toggleMute}
            onToggleCam={voice.toggleCam}
            onReconnectVoice={voice.reconnectVoice}
            onToggleTestAudio={() => void voice.toggleTestAudio()}
            onToggleChat={() => {
              setVibeTrayOpen(false);
              setChatOpen((v) => !v);
            }}
            onToggleVibes={() => {
              setChatOpen(false);
              setVibeTrayOpen((v) => !v);
            }}
          />

          <ChatAndPollDrawer
            players={activePayload.room.players}
            myId={myId}
            chat={activePayload.chat}
            poll={activePayload.poll}
            isOpen={chatOpen}
            onClose={() => setChatOpen(false)}
          />
        </div>
      )}
    </>
  );
}