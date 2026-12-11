import { io, Socket } from 'socket.io-client';
import { ClientToServerEvents, ServerToClientEvents } from '@nightfall/shared';

export const SERVER_URL = (import.meta.env.VITE_SERVER_URL || 'http://localhost:4000')
  .trim()
  .replace(/\/$/, '');

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(SERVER_URL, {
  autoConnect: true,
  transports: ['polling', 'websocket'],
});