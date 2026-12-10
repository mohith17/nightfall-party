import { useEffect, useState } from 'react';
import { PersonalizedGamePayload } from '@nightfall/shared';
import { socket } from './socketClient';

export function useRoomSync() {
  const [payload, setPayload] = useState<PersonalizedGamePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [myId, setMyId] = useState<string>(socket.id ?? '');

  useEffect(() => {
    if (socket.id) setMyId(socket.id);

    const onConnect = () => setMyId(socket.id ?? '');
    const onSync = (data: PersonalizedGamePayload) => {
      if (socket.id) setMyId(socket.id);
      setPayload(data);

      // Automatically shift screen to dark mode at night and pastel light mode during day!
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
      setPayload(null);
      setError(reason);
      setTimeout(() => setError(null), 4000);
    };

    socket.on('connect', onConnect);
    socket.on('room:sync', onSync);
    socket.on('room:error', onError);
    socket.on('room:kicked', onKicked);
    return () => {
      socket.off('connect', onConnect);
      socket.off('room:sync', onSync);
      socket.off('room:error', onError);
      socket.off('room:kicked', onKicked);
    };
  }, []);

  return { payload, myId, error };
}