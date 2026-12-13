interface PlatformGuideTabsProps {
  tab: 'MAFIA_FULL' | 'LOBBY_HOST' | 'VOICE_CHAT';
}

export function PlatformGuideTabs({ tab }: PlatformGuideTabsProps) {
  if (tab === 'MAFIA_FULL') {
    return (
      <div style={{ display: 'grid', gap: 8, fontSize: '0.78rem', lineHeight: 1.45 }}>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
          <strong>🌙 Night Turns (Silent Mics):</strong> Every night role gets <strong>1 locked pick</strong> (or <strong>Skip Chance</strong>). Once all members of that role lock in, the timer jumps to <strong>3s</strong>. If someone forgets to pick, a timeout alert warns the town.
        </div>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'rgba(225, 29, 72, 0.1)' }}>
          <strong>🔪 Mafia:</strong> Picks 1 target to eliminate at night (or skips). Coordinates privately in the locked <strong>MAFIA</strong> chat tab.
        </div>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'rgba(16, 185, 129, 0.1)' }}>
          <strong>🩺 Doctor:</strong> Protects 1 player—including <strong>themselves</strong>—from Mafia attack. Coordinates in the <strong>DOCTOR</strong> chat tab.
        </div>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'rgba(56, 189, 248, 0.1)' }}>
          <strong>🔍 Detective:</strong> Investigates 1 suspect per night. At Dawn, an animated <strong>Classified Dossier</strong> stamps them <em>Mafia</em> or <em>Innocent</em> and saves to your <strong>Case File</strong>.
        </div>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
          <strong>✍️ 10s Last Will & Chronicle:</strong> Eliminated players get <strong>10 seconds</strong> to post a Last Will visible until voting ends. Every Dawn & Vote verdict is saved as a clickable stamp in the <strong>Nightfall Chronicle</strong>.
        </div>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--accent-soft)' }}>
          <strong>⚡ Chaos Mods (Lobby):</strong> <em>Secret Jester</em> (wins instantly if voted out), <em>Pass the Mic</em> (15s solo speaker spotlight), <em>Anon Whisper</em> (1 untraceable message), and <em>Karma Trap</em> (voting out a Civilian eliminates their #1 accuser).
        </div>
      </div>
    );
  }

  if (tab === 'LOBBY_HOST') {
    return (
      <div style={{ display: 'grid', gap: 8, fontSize: '0.78rem', lineHeight: 1.45 }}>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
          <strong>🎟️ Room Persistence & Waiting Lounge:</strong> One room stays alive across multiple games! Friends who join mid-round enter a listen-only <strong>Waiting Lounge</strong> so nothing gets spoiled, then auto-join when the match ends.
        </div>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
          <strong>🎨 Theme & Switch Game Dropdowns:</strong> In the top-right Lobby bar, the Host can switch between <strong>Pastel</strong>, <strong>Burgundy</strong>, and <strong>Midnight</strong> themes or swap games (<strong>Mafia</strong>, <strong>Undercover</strong>, <strong>Secret Council</strong>, <strong>Vibe Dial</strong>) without kicking anyone.
        </div>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
          <strong>⚙️ Deck Setup & Pacing:</strong> Customize Mafia/Doctor/Detective counts, <strong>Debate</strong> duration (60s–120s), and <strong>Night Turn</strong> timer (15s–35s). Choose <strong>System Auto</strong> or <strong>Human Host (God Mode)</strong> to pace phases manually.
        </div>
        <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--accent-soft)' }}>
          <strong>🏁 Post-Game Back to Lobby:</strong> After Mafia ends, everyone can read unlocked secret chats and tap <strong>Back to Lobby</strong> at their own pace (or Host can tap <strong>Bring All</strong>).
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 8, fontSize: '0.78rem', lineHeight: 1.45 }}>
      <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
        <strong>🎙️ Smart Phase Voice:</strong> Mics auto-lock during silent night phases so nobody leaks their role, then unlock automatically for <strong>Day Debate</strong> and <strong>Voting</strong>. Eliminated players enter a private <strong>Ghost Channel</strong>.
      </div>
      <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
        <strong>🎚️ Studio Audio Kit (Bottom Dock → Audio):</strong> Switch your <strong>Microphone</strong> or <strong>Speaker/Headset</strong> live, test your mic on the VU meter, adjust <strong>SFX Volume</strong>, and drag <strong>individual volume sliders</strong> for each friend.
      </div>
      <div style={{ padding: '9px 12px', borderRadius: 12, background: 'rgba(225, 29, 72, 0.1)' }}>
        <strong>🔴 Clickable Voice Dots:</strong> See a red or amber dot next to a player’s name in the Voice Dock? <strong>Tap their name chip</strong> to see the exact mic/browser issue, fix steps, or send them a 1-tap audio alert!
      </div>
      <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
        <strong>💬 Role Chat, Vibes & Sus Meter:</strong> Use <strong>Chat</strong> to switch between <em>Public</em> and secret <em>Role Channels</em> (with Edit/Delete on your messages), launch polls, tag suspects on the <strong>Sus Meter</strong>, or drop <strong>Meme Sounds</strong> in <strong>Vibes</strong>.
      </div>
    </div>
  );
}