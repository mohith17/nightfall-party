import { io, Socket } from 'socket.io-client';
import { ClientToServerEvents, ServerToClientEvents } from '@nightfall/shared';

export const SERVER_URL = (import.meta.env.VITE_SERVER_URL || 'http://localhost:4000')
  .trim()
  .replace(/\/$/, '');

// Persistent device ID so refreshing or opening 2 tabs in the same browser counts as 1 online user
function getDeviceId(): string {
  if (typeof window === 'undefined') return 'ssr';
  const key = 'afterhours_device_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `dev_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(SERVER_URL, {
  autoConnect: true,
  transports: ['polling', 'websocket'],
  auth: { deviceId: getDeviceId() },
});

// Close transport cleanly on page refresh/close so Render drops the old socket immediately
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (socket.connected) socket.disconnect();
  });
}