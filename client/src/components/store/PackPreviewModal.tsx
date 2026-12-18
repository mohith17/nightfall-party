import { useEffect, useRef, useState } from 'react';
import { Headphones, Mic, Play, Sparkles, Volume2, X, Zap } from 'lucide-react';
import { ScenePackItem, VoicePersonaItem } from '../../config/packCatalog';
import {
  SOUNDSCAPE_CHANNELS,
  soundscapeEngine,
  SoundscapeId,
} from '../../audio/soundscapeEngine';
import { PillButton } from '../../ui/primitives/PillButton';

interface PackPreviewModalProps {
  scene: ScenePackItem | null;
  voice: VoicePersonaItem | null;
  isUnlocked: boolean;
  creditsLeft: number;
  onClose: () => void;
  onClaimOrUnlock: (itemId: string) => void;
}

// Synthesizes a crisp signature entrance SFX for each Voice Persona (zero external audio files)
function playPersonaAbilitySfx(filter: VoicePersonaItem['dspFilter']) {
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  if (filter === 'doom-metal') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.65);
  } else if (filter === 'suit-ai') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(1240, now + 0.35);
  } else if (filter === 'vigilante') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.5);
  } else {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.55);
  }

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.22, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.72);
  window.setTimeout(() => void ctx.close().catch(() => {}), 900);
}

export function PackPreviewModal({
  scene,
  voice,
  isUnlocked,
  creditsLeft,
  onClose,
  onClaimOrUnlock,
}: PackPreviewModalProps) {
  const open = Boolean(scene || voice);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Scene customizable ambient audio state
  const [mix, setMix] = useState<Record<SoundscapeId, number>>({
    rain: 0,
    brown: 0,
    fire: 0,
    wind: 0,
  });

  // Voice 7-second preview countdown + live speaking animation state
  const [previewSecs, setPreviewSecs] = useState(0);
  const [micNote, setMicNote] = useState('');
  const micCleanupRef = useRef<(() => void) | null>(null);

  // Start scene ambient mix when opening a Living Scene preview
  useEffect(() => {
    if (!scene) return;
    setMix(scene.defaultAudio);
    for (const [k, v] of Object.entries(scene.defaultAudio)) {
      soundscapeEngine.setVolume(k as SoundscapeId, v);
    }
    return () => soundscapeEngine.stopAll();
  }, [scene]);

  // Animated 80% Canvas Renderer for Living Scene previews
  useEffect(() => {
    if (!scene || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.6 + Math.random() * 1.8,
      v: 0.25 + Math.random() * 0.9,
    }));

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const w = (canvas.width = canvas.clientWidth || 800);
      const h = (canvas.height = canvas.clientHeight || 500);
      const t = (now - start) / 1000;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, scene.gradient[0]);
      grad.addColorStop(0.55, scene.gradient[1]);
      grad.addColorStop(1, scene.gradient[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Ambient glow orb
      const orb = ctx.createRadialGradient(w * 0.5, h * 0.38, 10, w * 0.5, h * 0.38, w * 0.45);
      orb.addColorStop(0, `${scene.accent}44`);
      orb.addColorStop(1, 'transparent');
      ctx.fillStyle = orb;
      ctx.fillRect(0, 0, w, h);

      // Lightning flash on Citadel Storm
      if (scene.particleKind === 'lightning' && Math.sin(t * 2.4) > 0.94) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
        ctx.fillRect(0, 0, w, h);
      }

      particles.forEach((p, idx) => {
        if (scene.particleKind === 'rain') {
          const y = ((p.y + t * p.v * 0.9) % 1) * h;
          const x = ((p.x - t * 0.08 + 10) % 1) * w;
          ctx.strokeStyle = `${scene.accent}99`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 5, y + 18);
          ctx.stroke();
        } else if (scene.particleKind === 'embers') {
          const y = ((1 - ((p.y + t * p.v * 0.25) % 1)) * h);
          const x = ((p.x + Math.sin(t + idx) * 0.02 + 1) % 1) * w;
          ctx.fillStyle = idx % 2 === 0 ? '#f59e0b' : '#fb7185';
          ctx.beginPath();
          ctx.arc(x, y, p.s * 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const y = ((p.y + t * p.v * 0.08) % 1) * h;
          const x = ((p.x + Math.sin(t * 0.6 + idx) * 0.015 + 1) % 1) * w;
          ctx.fillStyle = `${scene.accent}bb`;
          ctx.beginPath();
          ctx.arc(x, y, p.s * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [scene]);

  // Stop voice preview cleanly on close
  const stopVoicePreview = () => {
    micCleanupRef.current?.();
    micCleanupRef.current = null;
    setPreviewSecs(0);
  };

  useEffect(() => {
    return () => stopVoicePreview();
  }, [voice, open]);

  // Launches the 7-Second Live Voice Persona Preview (live DSP mic loopback + ability burst!)
  const startSevenSecVoicePreview = async () => {
    if (!voice) return;
    stopVoicePreview();
    playPersonaAbilitySfx(voice.dspFilter);
    setPreviewSecs(7);
    setMicNote('Speak now — testing live voice persona for 7s...');

    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new Ctx();
      const src = ctx.createMediaStreamSource(stream);
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      gain.gain.value = 0.85;

      if (voice.dspFilter === 'doom-metal') {
        filter.type = 'bandpass';
        filter.frequency.value = 420;
        filter.Q.value = 2.6;
      } else if (voice.dspFilter === 'suit-ai' || voice.dspFilter === 'radio') {
        filter.type = 'bandpass';
        filter.frequency.value = 1650;
        filter.Q.value = 3.2;
      } else if (voice.dspFilter === 'vigilante') {
        filter.type = 'lowpass';
        filter.frequency.value = 540;
      } else {
        filter.type = 'highpass';
        filter.frequency.value = 380;
      }

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
    } catch {
      setMicNote('Mic blocked — previewing visual persona + ability sound for 7s!');
    }

    const tickId = window.setInterval(() => {
      setPreviewSecs((prev) => {
        if (prev <= 1) {
          stopVoicePreview();
          setMicNote('7-second preview finished! Grab a Pick Credit to use in live rooms.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    micCleanupRef.current = () => {
      window.clearInterval(tickId);
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx) void ctx.close().catch(() => {});
    };
  };

  if (!open) return null;

  const itemId = scene?.id ?? voice?.id ?? '';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 98,
        background: 'rgba(4, 6, 14, 0.78)',
        backdropFilter: 'blur(10px)',
        display: 'grid',
        placeItems: 'center',
        padding: 12,
      }}
    >
      {/* 80% Viewport Interactive Preview Window */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="bloomm-card"
        style={{
          width: 'min(92vw, 1080px)',
          height: 'min(82dvh, 720px)',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 20,
          borderColor: scene?.accent ?? voice?.tagColor ?? 'var(--accent)',
        }}
      >
        {/* Live Canvas Layer for Scene Previews */}
        {scene && (
          <canvas
            ref={canvasRef}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 0 }}
          />
        )}

        {/* Top Bar */}
        <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span
            className="bloomm-pill"
            style={{
              background: 'rgba(8, 12, 24, 0.72)',
              borderColor: scene?.accent ?? voice?.tagColor,
              color: scene?.accent ?? voice?.tagColor,
            }}
          >
            <Sparkles size={13} />
            {scene ? `LIVE SCENE PREVIEW · ${scene.emoji} ${scene.name}` : `7s VOICE PERSONA PREVIEW · ${voice?.emoji} ${voice?.name}`}
          </span>

          <PillButton onClick={onClose} style={{ padding: '6px 10px', background: 'rgba(8, 12, 24, 0.72)' }}>
            <X size={16} /> Close
          </PillButton>
        </div>

        {/* Center Stage */}
        <div style={{ position: 'relative', zIndex: 2, display: 'grid', placeItems: 'center', gap: 14, textAlign: 'center', margin: 'auto 0' }}>
          {scene ? (
            <div
              className="bloomm-card"
              style={{ maxWidth: 460, padding: 18, background: 'rgba(10, 14, 26, 0.65)', display: 'grid', gap: 10 }}
            >
              <div style={{ fontSize: '1.25rem', fontWeight: 900 }}>
                {scene.emoji} {scene.name}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{scene.tagline}</div>

              {/* Customizable Little Ambient Audio Sliders */}
              <div style={{ display: 'grid', gap: 6, marginTop: 4, textAlign: 'left' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 900, color: scene.accent, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Headphones size={12} /> CUSTOMIZE SCENE AUDIO
                </div>
                {SOUNDSCAPE_CHANNELS.map((ch) => (
                  <div key={ch.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.74rem' }}>
                    <span style={{ width: 135 }}>{ch.emoji} {ch.label}</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={mix[ch.id]}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setMix((prev) => ({ ...prev, [ch.id]: v }));
                        soundscapeEngine.setVolume(ch.id, v);
                      }}
                      style={{ flex: 1, accentColor: scene.accent, cursor: 'pointer' }}
                    />
                    <span style={{ width: 32, textAlign: 'right', color: 'var(--text-muted)' }}>{mix[ch.id]}%</span>
                  </div>
                ))}
              </div>
            </div>
          ) : voice ? (
            <div style={{ display: 'grid', gap: 14, justifyItems: 'center', maxWidth: 460 }}>
              {/* Live Simulated Speaking Avatar + Pop-Up Emoji + Colored Name Tag */}
              <div style={{ position: 'relative' }}>
                {previewSecs > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      top: -22,
                      right: -18,
                      fontSize: '1.6rem',
                      animation: 'pulseBeacon 0.7s ease-in-out infinite',
                    }}
                  >
                    {voice.speakingBurst}
                  </div>
                )}
                <div
                  style={{
                    width: 104,
                    height: 104,
                    borderRadius: '50%',
                    border: `4px solid ${voice.tagColor}`,
                    boxShadow: previewSecs > 0 ? voice.tagGlow : 'none',
                    background: 'var(--bg-pill)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '2.6rem',
                    transition: 'box-shadow 180ms ease',
                  }}
                >
                  {voice.emoji}
                </div>
              </div>

              <span
                className="bloomm-pill"
                style={{
                  borderColor: voice.tagColor,
                  color: voice.tagColor,
                  boxShadow: previewSecs > 0 ? voice.tagGlow : 'none',
                  fontSize: '0.92rem',
                  fontWeight: 900,
                }}
              >
                {voice.emoji} mohh · {voice.name}
              </span>

              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                <strong style={{ color: voice.tagColor }}>Ability — {voice.abilityName}:</strong> {voice.abilityDesc}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <PillButton
                  variant="primary"
                  onClick={() => void startSevenSecVoicePreview()}
                  style={{ background: voice.tagColor }}
                >
                  {previewSecs > 0 ? <Mic size={15} /> : <Play size={15} />}
                  {previewSecs > 0 ? `Live Preview: ${previewSecs}s left...` : 'Start 7-Second Live Preview'}
                </PillButton>
                <PillButton onClick={() => playPersonaAbilitySfx(voice.dspFilter)}>
                  <Volume2 size={14} /> Test Ability SFX
                </PillButton>
              </div>

              {micNote && (
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: voice.tagColor }}>{micNote}</div>
              )}
            </div>
          ) : null}
        </div>

        {/* Bottom Unlock / Claim CTA */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            paddingTop: 10,
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            {isUnlocked
              ? 'You own this pack!'
              : creditsLeft > 0
                ? `You have ${creditsLeft} Pack Pick Credit${creditsLeft > 1 ? 's' : ''} ready to spend!`
                : 'Included as 1 of your 2 custom picks in AfterHours Plus (₹199).'}
          </span>

          {!isUnlocked && (
            <PillButton variant="primary" onClick={() => onClaimOrUnlock(itemId)}>
              <Zap size={14} />
              {creditsLeft > 0 ? 'Claim Now (1 Pick Credit)' : 'Unlock with Founder Pass (₹199)'}
            </PillButton>
          )}
        </div>
      </div>
    </div>
  );
}