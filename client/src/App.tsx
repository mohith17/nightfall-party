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

export function App() {
  const { payload, myId, error } = useRoomSync();
  const [chatOpen, setChatOpen] = useState(false);
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);

  const inRoom = Boolean(payload?.room);
  const chatCount = payload?.chat.length ?? 0;

  useEffect(() => {
    if (chatOpen) setLastSeenChatCount(chatCount);
  }, [chatOpen, chatCount]);

  const unreadChatCount = chatOpen ? 0 : Math.max(0, chatCount - lastSeenChatCount);

  const phaseName = payload?.phase?.phaseName ?? 'LOBBY';
  const isNightPhase = Boolean(
    payload?.room.status === 'IN_GAME' && phaseName.startsWith('NIGHT_')
  );

  const myPermissions = payload?.phase?.voiceMatrix[myId];
  const isDeafenedByPhase = Boolean(
    payload?.room.status === 'IN_GAME' &&
      myPermissions &&
      myPermissions.canSpeakTo.length === 0
  );

  const allowedSpeakerIds = payload
    ? payload.room.status === 'IN_GAME' && myPermissions
      ? myPermissions.canHearFrom
      : payload.room.players.map((p) => p.id)
    : [];

  const voice = useVoiceRoom(
    inRoom,
    payload?.room.code ?? '',
    myId,
    allowedSpeakerIds,
    isDeafenedByPhase,
    isNightPhase
  );

  useSystemAudioCue(
    payload?.phase?.audioCue,
    payload?.room.conductorMode === 'SYSTEM'
  );

  const partyState = payload?.party ?? {
    susVotes: {},
    ghostOmenVotes: {},
    ghostHauntUsed: false,
  };

  const chaosState = payload?.chaos ?? {
    activeMutator: 'NONE' as const,
    spotlightPlayerId: null,
    spotlightEndsAt: null,
    anonWhisperUsedBy: [],
  };

  // Find current Hot Seat leader for Face-Off Cam ring
  let hotSeatPlayerId: string | null = null;
  let maxSus = 0;
  if (payload && phaseName.startsWith('DAY')) {
    for (const p of payload.room.players) {
      const count = partyState.susVotes[p.id]?.length ?? 0;
      if (count > maxSus) {
        maxSus = count;
        hotSeatPlayerId = p.id;
      }
    }
  }

  const gameViewObj = (payload?.gameView ?? {}) as { myRole?: string; isAlive?: boolean };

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

      {!payload ? (
        <HomePage />
      ) : (
        <div style={{ paddingBottom: 'calc(150px + env(safe-area-inset-bottom))' }}>
          <FaceOffCamStrip
            players={payload.room.players}
            myId={myId}
            videoTrackMap={voice.videoTrackMap}
            speakingIds={voice.speakingIds}
            hotSeatPlayerId={hotSeatPlayerId}
            isNightPhase={isNightPhase}
          />

          {payload.room.status === 'IN_GAME' && payload.phase ? (
            payload.room.gameId === 'undercover' ? (
            <UndercoverBoard
              room={payload.room}
              phase={payload.phase}
              gameView={payload.gameView}
              myId={myId}
            />
          ) : (
            <MafiaBoard
              room={payload.room}
              phase={payload.phase}
              gameView={payload.gameView}
              myId={myId}
            />
            )
          ) : (
            <LobbyView room={payload.room} myId={myId} mySpeaking={voice.isSpeaking} />
          )}

          <PartyOverlay
            gameId={payload.room.gameId}
            players={payload.room.players}
            myId={myId}
            isInGame={payload.room.status === 'IN_GAME'}
            phaseName={phaseName}
            myRole={gameViewObj.myRole ?? 'CIVILIAN'}
            isAlive={gameViewObj.isAlive ?? true}
            isGhost={Boolean(myPermissions?.isGhostChannel)}
            party={partyState}
            chaos={chaosState}
          />

          <VoiceDock
            roomCode={payload.room.code}
            isLobby={payload.room.status === 'LOBBY'}
            players={payload.room.players}
            myId={myId}
            connectedVoiceIds={voice.connectedVoiceIds}
            speakingIds={voice.speakingIds}
            phaseLabel={payload.phase ? payload.phase.phaseName.replaceAll('_', ' ') : 'LOBBY VOICE'}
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
            onToggleMute={voice.toggleMute}
            onToggleCam={voice.toggleCam}
            onReconnectVoice={voice.reconnectVoice}
            onToggleTestAudio={() => void voice.toggleTestAudio()}
            onToggleChat={() => setChatOpen((v) => !v)}
          />

          <ChatAndPollDrawer
            players={payload.room.players}
            myId={myId}
            chat={payload.chat}
            poll={payload.poll}
            isOpen={chatOpen}
            onClose={() => setChatOpen(false)}
          />
        </div>
      )}
    </>
  );
}