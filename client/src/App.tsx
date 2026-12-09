import { useRoomSync } from './socket/useRoomSync';
import { useVoiceRoom } from './voice/useVoiceRoom';
import { HomePage } from './pages/HomePage';
import { LobbyView } from './components/lobby/LobbyView';
import { VoiceDock } from './components/voice/VoiceDock';

export function App() {
  const { payload, myId, error } = useRoomSync();
  const inRoom = Boolean(payload?.room);
  const voice = useVoiceRoom(inRoom);

  const myPermissions = payload?.phase?.voiceMatrix[myId];
  const isDeafenedByPhase = Boolean(
    payload?.room.status === 'IN_GAME' &&
      myPermissions &&
      myPermissions.canSpeakTo.length === 0 &&
      myPermissions.canHearFrom.length === 0
  );

  return (
    <>
      {error && (
        <div
          className="bloomm-pill"
          style={{ position: 'fixed', top: 16, right: 16, background: 'var(--accent)', color: '#fff', zIndex: 60 }}
        >
          {error}
        </div>
      )}

      {!payload ? (
        <HomePage />
      ) : (
        <>
          <LobbyView room={payload.room} myId={myId} mySpeaking={voice.isSpeaking} />
          <VoiceDock
            phaseLabel={payload.phase ? payload.phase.phaseName.replace('_', ' ') : 'LOBBY VOICE'}
            isDeafenedByPhase={isDeafenedByPhase}
            isMuted={voice.isMuted}
            isSpeaking={voice.isSpeaking}
            voiceNote={voice.voiceNote}
            onToggleMute={voice.toggleMute}
          />
        </>
      )}
    </>
  );
}