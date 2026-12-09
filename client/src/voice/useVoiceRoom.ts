import { useCallback, useEffect, useRef, useState } from 'react';
import { socket } from '../socket/socketClient';

export function useVoiceRoom(inRoom: boolean) {
  const [voiceReady, setVoiceReady] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string>('Connecting voice...');
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const syncSubscriptions = useCallback(() => {
    socket.emit('voice:syncSubscriptions', async (res) => {
      const pc = pcRef.current;
      if (!res.ok || !pc || !res.requiresRenegotiation || !res.sessionDescription) return;
      await pc.setRemoteDescription(res.sessionDescription);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('voice:renegotiate', { sessionDescription: { type: 'answer', sdp: answer.sdp ?? '' } }, () => {});
    });
  }, []);

  useEffect(() => {
    if (!inRoom) return;
    let cancelled = false;

    async function bootVoice() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) return;
        streamRef.current = stream;

        // Local mic volume detector for glowing avatar ring
        const audioCtx = new AudioContext();
        const analyser = audioCtx.createAnalyser();
        audioCtx.createMediaStreamSource(stream).connect(analyser);
        const bins = new Uint8Array(analyser.frequencyBinCount);
        const meter = setInterval(() => {
          analyser.getByteFrequencyData(bins);
          const avg = bins.reduce((a, b) => a + b, 0) / bins.length;
          setIsSpeaking(avg > 18 && !stream.getAudioTracks()[0]?.muted);
        }, 120);

        socket.emit('voice:init', async (initRes) => {
          if (!initRes.ok || !initRes.iceServers) {
            setVoiceNote(initRes.error ?? 'Voice offline');
            return;
          }
          const pc = new RTCPeerConnection({ iceServers: initRes.iceServers });
          pcRef.current = pc;

          pc.ontrack = (ev) => {
            const audio = new Audio();
            audio.srcObject = ev.streams[0];
            void audio.play();
          };

          const transceiver = pc.addTransceiver(stream.getAudioTracks()[0], { direction: 'sendonly' });
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);

          socket.emit(
            'voice:publishTrack',
            { sessionDescription: { type: 'offer', sdp: offer.sdp ?? '' }, mid: transceiver.mid ?? '0' },
            async (pubRes) => {
              if (pubRes.ok && pubRes.sessionDescription) {
                await pc.setRemoteDescription(pubRes.sessionDescription);
                setVoiceReady(true);
                setVoiceNote('Live SFU Connected');
                syncSubscriptions();
              }
            }
          );
        });

        return () => clearInterval(meter);
      } catch {
        setVoiceNote('Mic blocked — listen only');
      }
    }

    void bootVoice();
    socket.on('voice:matrixUpdated', syncSubscriptions);
    return () => {
      cancelled = true;
      socket.off('voice:matrixUpdated', syncSubscriptions);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
    };
  }, [inRoom, syncSubscriptions]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    socket.emit('voice:toggleMute', next);
  };

  return { voiceReady, isMuted, isSpeaking, voiceNote, toggleMute };
}