import { lazy, Suspense, useEffect, useState } from 'react';
import { PersonalizedGamePayload, Player, ThemeId } from '@nightfall/shared';
import { socket } from '../socket/socketClient';
import { useVoiceRoom } from '../voice/useVoiceRoom';
import { useSystemAudioCue } from '../audio/useSystemAudioCue';
import { useUiScale } from '../ui/theme/useUiScale';
import { ACTIVE_COMBO, FEATURES } from '../config/featureRegistry';
import { BackdropHost } from '../ui/effects/BackdropHost';
import { SafeBoundary } from '../ui/primitives/SafeBoundary';
import { ArenaLoader } from '../ui/effects/ArenaLoader';
import { LobbyView } from '../components/lobby/LobbyView';
import { WaitingLoungeView } from '../components/lobby/WaitingLoungeView';
import { VoiceDock } from '../components/voice/VoiceDock';
import { FaceOffCamStrip } from '../components/voice/FaceOffCamStrip';
import { AudioKitModal } from '../components/voice/AudioKitModal';
import { VoiceHealthModal } from '../components/voice/VoiceHealthModal';
import { ChatAndPollDrawer } from '../components/chat/ChatAndPollDrawer';
import { PartyOverlay } from '../components/party/PartyOverlay';
import { TalkToDevModal } from '../components/dev/TalkToDevModal';

const MafiaBoard = lazy(() =>
  import('../components/games/mafia/MafiaBoard').then((m) => ({ default: m.MafiaBoard }))
);
const UndercoverBoard = lazy(() =>
  import('../components/games/undercover/UndercoverBoard').then((m) => ({ default: m.UndercoverBoard }))
);
const AvalonBoard = lazy(() =>
  import('../components/games/avalon/AvalonBoard').then((m) => ({ default: m.AvalonBoard }))
);
const VibeDialBoard = lazy(() =>
  import('../components/games/wavelength/VibeDialBoard').then((m) => ({ default: m.VibeDialBoard }))
);

interface RoomArenaViewProps {
  activePayload: PersonalizedGamePayload;
  effectiveTheme: ThemeId;
  myId: string;
  onExitRoom: () => void;
}

export function RoomArenaView({
  activePayload,
  effectiveTheme,
  myId,
  onExitRoom,
}: RoomArenaViewProps) {
  const { uiScale, cycleScale } = useUiScale();
  const [chatOpen, setChatOpen] = useState(false);
  const [vibeTrayOpen, setVibeTrayOpen] = useState(false);
  const [chaosModalOpen, setChaosModalOpen] = useState(false);
  const [audioKitOpen, setAudioKitOpen] = useState(false);
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);
  const [nudgeBanner, setNudgeBanner] = useState<string | null>(null);
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);

  useEffect(() => {
    const onNudged = ({ fromName }: { fromName: string }) => {
      setNudgeBanner(`${fromName} nudged you to check your mic/audio!`);
      setInspectedPlayerId(myId);
      window.setTimeout(() => setNudgeBanner(null), 5000);
    };
    socket.on('voice:nudged', onNudged);
    return () => {
      socket.off('voice:nudged', onNudged);
    };
  }, [myId]);

  const me = activePayload.room.players.find((p) => p.id === myId);
  const phaseName = activePayload.phase?.phaseName ?? 'LOBBY';
  const isInWaitingLounge = Boolean(activePayload.room.status === 'IN_GAME' && me?.inWaitingLounge);

  const showLobbyView = Boolean(
    activePayload.room.status === 'LOBBY' ||
      (activePayload.room.status === 'IN_GAME' && phaseName === 'GAME_OVER' && me?.readyInLobby === true)
  );

  const chatCount = activePayload.chat.length;
  useEffect(() => {
    if (chatOpen) setLastSeenChatCount(chatCount);
  }, [chatOpen, chatCount]);

  const unreadChatCount = chatOpen ? 0 : Math.max(0, chatCount - lastSeenChatCount);
  const isNightPhase = Boolean(!showLobbyView && phaseName.startsWith('NIGHT_'));

  const loungeState = activePayload.lounge ?? {
    booths: [],
    playerSpaces: {},
    jukebox: { videoId: null, title: '', isPlaying: false, startedAt: 0, pausedAtSec: 0, addedBy: '' },
    icebreaker: null,
  };
  const mySpaceId = showLobbyView ? (loungeState.playerSpaces[myId] ?? 'MAIN') : 'MAIN';
  const myBooth = loungeState.booths.find((b) => b.id === mySpaceId);

  const myPermissions = activePayload.phase?.voiceMatrix[myId];
  const isDeafenedByPhase = Boolean(
    isInWaitingLounge ||
      (!showLobbyView &&
        activePayload.room.status === 'IN_GAME' &&
        myPermissions &&
        myPermissions.canSpeakTo.length === 0)
  );

  // In Lobby/Lounge, isolate audio instantaneously to players in my current floor/booth!
  const allowedSpeakerIds =
    !showLobbyView && activePayload.room.status === 'IN_GAME' && myPermissions
      ? myPermissions.canHearFrom
      : activePayload.room.players
          .filter((p) => (loungeState.playerSpaces[p.id] ?? 'MAIN') === mySpaceId)
          .map((p) => p.id);

  const visibleCamPlayers = showLobbyView
    ? activePayload.room.players.filter((p) => (loungeState.playerSpaces[p.id] ?? 'MAIN') === mySpaceId)
    : activePayload.room.players;

  const voice = useVoiceRoom(
    true,
    activePayload.room.code,
    myId,
    allowedSpeakerIds,
    isDeafenedByPhase,
    isNightPhase
  );

  useSystemAudioCue(activePayload.phase?.audioCue, activePayload.room.conductorMode === 'SYSTEM');

  const partyState = activePayload.party ?? { susVotes: {}, ghostOmenVotes: {}, ghostHauntUsed: false };
  const chaosState = activePayload.chaos ?? {
    activeMutator: 'NONE' as const,
    spotlightPlayerId: null,
    spotlightEndsAt: null,
    anonWhisperUsedBy: [],
  };

  let hotSeatPlayerId: string | null = null;
  let maxSus = 0;
  if (!showLobbyView && phaseName.startsWith('DAY')) {
    for (const p of activePayload.room.players) {
      const count = partyState.susVotes[p.id]?.length ?? 0;
      if (count > maxSus) {
        maxSus = count;
        hotSeatPlayerId = p.id;
      }
    }
  }

  const gameViewObj = (activePayload.gameView ?? {}) as { myRole?: string; isAlive?: boolean };
  const inspectedPlayer: Player | null =
    activePayload.room.players.find((p) => p.id === inspectedPlayerId) ?? null;

  const handleExit = () => {
    setChatOpen(false);
    setVibeTrayOpen(false);
    setChaosModalOpen(false);
    setAudioKitOpen(false);
    setInspectedPlayerId(null);
    onExitRoom();
  };

  return (
    <>
      {/* Plug-and-Play In-Room Backdrop with Auto-Fallback */}
      <BackdropHost
        plugin={ACTIVE_COMBO.roomBackdrop}
        theme={effectiveTheme}
        phaseName={phaseName}
        inGame={!showLobbyView}
      />

      {nudgeBanner && (
        <div
          className="bloomm-pill"
          style={{
            position: 'fixed',
            top: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#f59e0b',
            color: '#111827',
            fontWeight: 800,
            zIndex: 92,
          }}
        >
          {nudgeBanner}
        </div>
      )}

      <div style={{ position: 'relative', zIndex: 2, paddingBottom: 'calc(146px + env(safe-area-inset-bottom))' }}>
        <FaceOffCamStrip
          players={visibleCamPlayers}
          myId={myId}
          videoTrackMap={voice.videoTrackMap}
          speakingIds={voice.speakingIds}
          hotSeatPlayerId={hotSeatPlayerId}
          isNightPhase={isNightPhase}
        />

        {isInWaitingLounge ? (
          <WaitingLoungeView
            room={activePayload.room}
            phase={activePayload.phase}
            myId={myId}
            onExitRoom={handleExit}
          />
        ) : !showLobbyView && activePayload.phase ? (
          <SafeBoundary
            name={`GameBoard:${activePayload.room.gameId}`}
            fallback={
              <div className="bloomm-card" style={{ maxWidth: 460, margin: '40px auto', padding: 22, textAlign: 'center' }}>
                <h3>Board hiccuped — Voice is still live!</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 6 }}>
                  Refresh to re-sync your game view without losing your seat.
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="bloomm-btn-primary"
                  style={{ marginTop: 12 }}
                >
                  Resync Match
                </button>
              </div>
            }
          >
            <Suspense fallback={<ArenaLoader stage="SYNCING" label="Entering Arena..." />}>
              {activePayload.room.gameId === 'undercover' ? (
                <UndercoverBoard room={activePayload.room} phase={activePayload.phase} gameView={activePayload.gameView} myId={myId} />
              ) : activePayload.room.gameId === 'avalon' ? (
                <AvalonBoard room={activePayload.room} phase={activePayload.phase} gameView={activePayload.gameView} myId={myId} />
              ) : activePayload.room.gameId === 'wavelength' ? (
                <VibeDialBoard room={activePayload.room} phase={activePayload.phase} gameView={activePayload.gameView} myId={myId} />
              ) : (
                <MafiaBoard
                  room={activePayload.room}
                  phase={activePayload.phase}
                  gameView={activePayload.gameView}
                  myId={myId}
                  onExitRoom={handleExit}
                />
              )}
            </Suspense>
          </SafeBoundary>
        ) : (
          <LobbyView
            room={activePayload.room}
            lounge={loungeState}
            duo={activePayload.duo}
            myId={myId}
            mySpeaking={voice.isSpeaking}
            speakingIds={voice.speakingIds}
            activeMutator={chaosState.activeMutator}
            onOpenChaosModal={() => setChaosModalOpen(true)}
            onExitRoom={handleExit}
          />
        )}

        {showLobbyView && FEATURES.talkToDev && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>
            <button
              type="button"
              onClick={() => setDevModalOpen(true)}
              className="bloomm-pill"
              style={{ padding: '6px 13px', fontSize: '0.74rem', borderColor: 'var(--accent)' }}
            >
              🫠 Short 1 player? Summon the Lonely Dev (or Report a Bug)
            </button>
          </div>
        )}

        <PartyOverlay
          gameId={activePayload.room.gameId}
          players={activePayload.room.players}
          myId={myId}
          isInGame={!showLobbyView && !isInWaitingLounge}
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
          isLobby={showLobbyView}
          players={activePayload.room.players}
          myId={myId}
          connectedVoiceIds={voice.connectedVoiceIds}
          speakingIds={voice.speakingIds}
          phaseLabel={
            isInWaitingLounge
              ? 'WAITING LOUNGE'
              : showLobbyView
                ? myBooth
                  ? `BOOTH: ${myBooth.name.toUpperCase()}`
                  : activePayload.room.startedInLounge
                    ? 'AFTERHOURS LOUNGE'
                    : 'MAIN LOUNGE'
                : activePayload.phase
                  ? activePayload.phase.phaseName.replaceAll('_', ' ')
                  : 'LOBBY VOICE'
          }
          isDeafenedByPhase={isDeafenedByPhase}
          isNightPhase={isNightPhase}
          isMuted={voice.isMuted}
          isCamOn={voice.isCamOn}
          isSpeaking={voice.isSpeaking}
          voiceNote={voice.voiceNote}
          sfuConnected={voice.sfuConnected}
          isReconnectingVoice={voice.isReconnectingVoice}
          unreadChatCount={unreadChatCount}
          chatOpen={chatOpen}
          vibesOpen={vibeTrayOpen}
          uiScale={uiScale}
          onCycleUiScale={cycleScale}
          onInspectPlayerVoice={(player) => setInspectedPlayerId(player.id)}
          onOpenAudioKit={() => setAudioKitOpen(true)}
          onToggleMute={voice.toggleMute}
          onToggleCam={voice.toggleCam}
          onReconnectVoice={voice.reconnectVoice}
          onToggleChat={() => {
            setVibeTrayOpen(false);
            setChatOpen((v) => !v);
          }}
          onToggleVibes={() => {
            setChatOpen(false);
            setVibeTrayOpen((v) => !v);
          }}
        />

        <AudioKitModal
          open={audioKitOpen}
          onClose={() => setAudioKitOpen(false)}
          players={activePayload.room.players}
          myId={myId}
          inputDevices={voice.inputDevices}
          outputDevices={voice.outputDevices}
          selectedInputId={voice.selectedInputId}
          selectedOutputId={voice.selectedOutputId}
          peerVolumes={voice.peerVolumes}
          dspOptions={voice.dspOptions}
          isTestingAudio={voice.isTestingAudio}
          isReconnectingVoice={voice.isReconnectingVoice}
          onSelectInput={(id) => void voice.selectInputDevice(id)}
          onSelectOutput={(id) => void voice.selectOutputDevice(id)}
          onChangePeerVolume={voice.setPeerVolume}
          onChangeDsp={voice.setDspOptions}
          onToggleTestAudio={() => void voice.toggleTestAudio()}
          onReconnectVoice={voice.reconnectVoice}
          localMicMediaTrack={voice.localMicMediaTrack}
        />

        <VoiceHealthModal
          targetPlayer={inspectedPlayer}
          myId={myId}
          inLiveKit={inspectedPlayer ? voice.connectedVoiceIds.includes(inspectedPlayer.id) : false}
          peerVolume={inspectedPlayer ? (voice.peerVolumes[inspectedPlayer.id] ?? 100) : 100}
          onChangePeerVolume={(v) => {
            if (inspectedPlayer) voice.setPeerVolume(inspectedPlayer.id, v);
          }}
          onClose={() => setInspectedPlayerId(null)}
          onResyncVoice={voice.reconnectVoice}
          onUnlockAudio={voice.unlockAudioPlayback}
          onOpenAudioKit={() => setAudioKitOpen(true)}
        />

        <ChatAndPollDrawer
          players={activePayload.room.players}
          myId={myId}
          myRole={gameViewObj.myRole}
          isAlive={gameViewObj.isAlive}
          phaseName={showLobbyView ? 'LOBBY' : phaseName}
          chat={activePayload.chat}
          poll={activePayload.poll}
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
        />

        <TalkToDevModal
          open={devModalOpen}
          onClose={() => setDevModalOpen(false)}
          defaultName={me?.name ?? ''}
          roomCode={activePayload.room.code}
          gameId={activePayload.room.gameId}
          phaseName={phaseName}
        />
      </div>
    </>
  );
}