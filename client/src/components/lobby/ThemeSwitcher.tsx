import { ThemeId } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';

const THEMES: { id: ThemeId; label: string; dot: string }[] = [
  { id: 'pastel-cream', label: 'Pastel', dot: '#e07a8f' },
  { id: 'burgundy-noir', label: 'Burgundy', dot: '#881337' },
  { id: 'midnight-velvet', label: 'Midnight', dot: '#6366f1' },
];

export function ThemeSwitcher({ current, isHost }: { current: ThemeId; isHost: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {THEMES.map((t) => (
        <button
          key={t.id}
          disabled={!isHost}
          onClick={() => socket.emit('room:updateSettings', { theme: t.id })}
          className="bloomm-pill"
          style={{
            borderColor: current === t.id ? 'var(--accent)' : 'var(--border-subtle)',
            opacity: !isHost && current !== t.id ? 0.55 : 1,
          }}
        >
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: t.dot }} />
          {t.label}
        </button>
      ))}
    </div>
  );
}