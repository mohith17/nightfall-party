import { useEffect, useState } from 'react';
import { PersonalizedGamePayload } from '@nightfall/shared';
import { socket } from './socketClient';
import { clearActiveRoom, getPlayerToken, getSavedRoom, saveActiveRoom } from './playerSession';

export function useRoomSync() {
  const [payload, setPayload] = useState<PersonalizedGamePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const myId = getPlayerToken();

  useEffect(() => {
    const tryReconnect = () => {
      const { code } = getSavedRoom();
      if (!code) return;
      socket.emit('room:reconnect', { code, playerToken: myId }, (res) => {
        if (!res.ok) clearActiveRoom();
      });
    };

    if (socket.connected) tryReconnect();

    const onSync = (data: PersonalizedGamePayload) => {
      saveActiveRoom(data.room.code);
      setPayload(data);

      if (data.room.status === 'IN_GAME' && data.phase) {
        const isNight = data.phase.phaseName.startsWith('NIGHT_');
        const activeTheme = isNight
          ? data.room.theme === 'burgundy-noir'
            ? 'burgundy-noir'
            : 'midnight-velvet'
          : 'pastel-cream';
        document.documentElement.setAttribute('data-theme', activeTheme);
      } else {
        document.documentElement.setAttribute('data-theme', data.room.theme);
      }
    };

    const onError = (msg: string) => {
      setError(msg);
      setTimeout(() => setError(null), 4000);
    };

    const onKicked = (reason: string) => {
      clearActiveRoom();
      setPayload(null);
      setError(reason);
      setTimeout(() => setError(null), 4000);
    };

    socket.on('connect', tryReconnect);
    socket.on('room:sync', onSync);
    socket.on('room:error', onError);
    socket.on('room:kicked', onKicked);
    return () => {
      socket.off('connect', tryReconnect);
      socket.off('room:sync', onSync);
      socket.off('room:error', onError);
      socket.off('room:kicked', onKicked);
    };
  }, [myId]);

  return { payload, myId, error };
}