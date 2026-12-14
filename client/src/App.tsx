import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Player } from '@nightfall/shared';
import { socket } from './socket/socketClient';
import { useRoomSync } from './socket/useRoomSync';
import { useVoiceRoom } from './voice/useVoiceRoom';
import { useSystemAudioCue } from './audio/useSystemAudioCue';
import { applyDocumentTheme } from './ui/theme/themeRegistry';
import { useUiScale } from './ui/theme/useUiScale';
import { AmbientParallax } from './ui/effects/AmbientParallax';
import { CursorSpotlight } from './ui/effects/CursorSpotlight';
import { RiftTransition } from './ui/effects/RiftTransition';
import { ArenaLoader } from './ui/effects/ArenaLoader';
import { HomePage } from './pages/HomePage';
import { LobbyView } from './components/lobby/LobbyView';
import { WaitingLoungeView } from './components/lobby/WaitingLoungeView';
import { VoiceDock } from './components/voice/VoiceDock';
import { FaceOffCamStrip } from './components/voice/FaceOffCamStrip';
import { AudioKitModal } from './components/voice/AudioKitModal';
import { VoiceHealthModal } from './components/voice/VoiceHealthModal';
import { ChatAndPollDrawer } from './components/chat/ChatAndPollDrawer';
import { PartyOverlay } from './components/party/PartyOverlay';

const MafiaBoard = lazy(() =>
  import('./components/games/mafia/MafiaBoard').then((m) => ({ default: m.MafiaBoard }))
);
const UndercoverBoard = lazy(() =>
  import('./components/games/undercover/UndercoverBoard').then((m) => ({ default: m.UndercoverBoard }))
);
const AvalonBoard = lazy(() =>
  import('./components/games/avalon/AvalonBoard').then((m) => ({ default: m.AvalonBoard }))
);
const VibeDialBoard = lazy(() =>
  import('./components/games/wavelength/VibeDialBoard').then((m) => ({ default: m.VibeDialBoard }))
);

export function App() {
  const { payload, myId, error } = useRoomSync();
  const { uiScale, cycleScale } = useUiScale();
  const [exitedRoomCode, setExitedRoomCode] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [vibeTrayOpen, setVibeTrayOpen] = useState(false);
  const [chaosModalOpen, setChaosModalOpen] = useState(false);
  const [audioKitOpen, setAudioKitOpen] = useState(false);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);
  const [nudgeBanner, setNudgeBanner] = useState<string | null>(null);
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);

  useEffect(() => {
    if (!payload) setExitedRoomCode(null);
    else if (exitedRoomCode && payload.room.code !== exitedRoomCode) setExitedRoomCode(null);
  }, [payload, exitedRoomCode]);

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

  const livePayload = payload && payload.room.code !== exitedRoomCode ? payload : null;

  // Compute live Rift trigger key
  const liveMe = livePayload?.room.players.find((p) => p.id === myId);
  const livePhaseName = livePayload?.phase?.phaseName ?? 'LOBBY';
  const liveInWaitingLounge = Boolean(livePayload?.room.status === 'IN_GAME' && liveMe?.inWaitingLounge);
  const liveShowLobbyView = Boolean(
    livePayload &&
      (livePayload.room.status === 'LOBBY' ||
        (livePayload.room.status === 'IN_GAME' &&
          livePhaseName === 'GAME_OVER' &&
          liveMe?.readyInLobby === true))
  );
  const liveViewMode = !livePayload
    ? 'home'
    : liveInWaitingLounge
      ? 'lounge'
      : liveShowLobbyView
        ? 'lobby'
        : 'game';

  const riftTrigger = `${livePayload?.room.code ?? 'home'}:${liveViewMode}:${
    liveShowLobbyView ? `${livePayload?.room.theme}:${livePayload?.room.gameId}` : 'locked'
  }`;

  // Hold the previous screen visible while Stage 1 black pixels drop, then swap under 100% black
  const [committedTrigger, setCommittedTrigger] = useState<string>(riftTrigger);
  const frozenPayloadRef = useRef<typeof livePayload>(livePayload);
  const latestTriggerRef = useRef<string>(riftTrigger);
  latestTriggerRef.current = riftTrigger;

  if (riftTrigger === committedTrigger) {
    frozenPayloadRef.current = livePayload;
  }

  const handleRiftBlackout = useCallback(() => {
    setCommittedTrigger(latestTriggerRef.current);
  }, []);

  const activePayload = riftTrigger === committedTrigger ? livePayload : frozenPayloadRef.current;

  const activeTheme = activePayload?.room.theme ?? 'pastel-cream';
  useEffect(() => {
    applyDocumentTheme(activeTheme);
  }, [activeTheme]);

  const inRoom = Boolean(activePayload?.room);
  const me = activePayload?.room.players.find((p) => p.id === myId);
  const phaseName = activePayload?.phase?.phaseName ?? 'LOBBY';
  const isInWaitingLounge = Boolean(activePayload?.room.status === 'IN_GAME' && me?.inWaitingLounge);

  const showLobbyView = Boolean(
    activePayload &&
      (activePayload.room.status === 'LOBBY' ||
        (activePayload.room.status === 'IN_GAME' &&
          phaseName === 'GAME_OVER' &&
          me?.readyInLobby === true))
  );

  const chatCount = activePayload?.chat.length ?? 0;
  useEffect(() => {
    if (chatOpen) setLastSeenChatCount(chatCount);
  }, [chatOpen, chatCount]);

  const unreadChatCount = chatOpen ? 0 : Math.max(0, chatCount - lastSeenChatCount);
  const isNightPhase = Boolean(!showLobbyView && phaseName.startsWith('NIGHT_'));

  const myPermissions = activePayload?.phase?.voiceMatrix[myId];
  const isDeafenedByPhase = Boolean(
    isInWaitingLounge ||
      (!showLobbyView &&
        activePayload?.room.status === 'IN_GAME' &&
        myPermissions &&
        myPermissions.canSpeakTo.length === 0)
  );

  const allowedSpeakerIds = activePayload
    ? !showLobbyView && activePayload.room.status === 'IN_GAME' && myPermissions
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

  useSystemAudioCue(activePayload?.phase?.audioCue, activePayload?.room.conductorMode === 'SYSTEM');

  const partyState = activePayload?.party ?? { susVotes: {}, ghostOmenVotes: {}, ghostHauntUsed: false };
  const chaosState = activePayload?.chaos ?? {
    activeMutator: 'NONE' as const,
    spotlightPlayerId: null,
    spotlightEndsAt: null,
    anonWhisperUsedBy: [],
  };

  let hotSeatPlayerId: string | null = null;
  let maxSus = 0;
  if (activePayload && !showLobbyView && phaseName.startsWith('DAY')) {
    for (const p of activePayload.room.players) {
      const count = partyState.susVotes[p.id]?.length ?? 0;
      if (count > maxSus) {
        maxSus = count;
        hotSeatPlayerId = p.id;
      }
    }
  }

  const gameViewObj = (activePayload?.gameView ?? {}) as { myRole?: string; isAlive?: boolean };
  const inspectedPlayer: Player | null =
    activePayload?.room.players.find((p) => p.id === inspectedPlayerId) ?? null;

  const handleExitRoom = () => {
    setChatOpen(false);
    setVibeTrayOpen(false);
    setChaosModalOpen(false);
    setAudioKitOpen(false);
    setInspectedPlayerId(null);
    if (livePayload) setExitedRoomCode(livePayload.room.code);
  };

  return (
    <>
      <AmbientParallax
        theme={activeTheme}
        phaseName={phaseName}
        inGame={Boolean(activePayload && !showLobbyView)}
      />
      <CursorSpotlight />
      <RiftTransition triggerKey={riftTrigger} onBlackout={handleRiftBlackout} />

      {error && (
        <div
          className="bloomm-pill"
          style={{ position: 'fixed', top: 16, right: 16, background: 'var(--accent)', color: '#fff', zIndex: 92 }}
        >
          {error}
        </div>
      )}

      {nudgeBanner && (
        <div
          className="bloomm-pill"
          style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', background: '#f59e0b', color: '#111827', fontWeight: 800, zIndex: 92 }}
        >
          {nudgeBanner}
        </div>
      )}

      <div style={{ position: 'relative', zIndex: 2 }}>
        {!activePayload ? (
          <HomePage />
        ) : (
          <div style={{ paddingBottom: 'calc(146px + env(safe-area-inset-bottom))' }}>
            <FaceOffCamStrip
              players={activePayload.room.players}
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
                onExitRoom={handleExitRoom}
              />
            ) : !showLobbyView && activePayload.phase ? (
              <Suspense fallback={<ArenaLoader stage="SYNCING" label="Entering Arena..." />}>
                {activePayload.room.gameId === 'undercover' ? (
                  <UndercoverBoard
                    room={activePayload.room}
                    phase={activePayload.phase}
                    gameView={activePayload.gameView}
                    myId={myId}
                  />
                ) : activePayload.room.gameId === 'avalon' ? (
                  <AvalonBoard
                    room={activePayload.room}
                    phase={activePayload.phase}
                    gameView={activePayload.gameView}
                    myId={myId}
                  />
                ) : activePayload.room.gameId === 'wavelength' ? (
                  <VibeDialBoard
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
                )}
              </Suspense>
            ) : (
              <LobbyView
                room={activePayload.room}
                myId={myId}
                mySpeaking={voice.isSpeaking}
                activeMutator={chaosState.activeMutator}
                onOpenChaosModal={() => setChaosModalOpen(true)}
                onExitRoom={handleExitRoom}
              />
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
                    ? 'LOBBY VOICE'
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
          </div>
        )}
      </div>
    </>
  );
}