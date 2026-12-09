import { useEffect, useState } from 'react';
import { PersonalizedGamePayload } from '@nightfall/shared';
import { socket } from './socketClient';

export function useRoomSync() {
  const [payload, setPayload] = useState<PersonalizedGamePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [myId, setMyId] = useState<string>(socket.id ?? '');

  useEffect(() => {
    const onConnect = () => setMyId(socket.id ?? '');
    const onSync = (data: PersonalizedGamePayload) => {
      setPayload(data);
      document.documentElement.setAttribute('data-theme', data.room.theme);
    };
    const onError = (msg: string) => {
      setError(msg);
      setTimeout(() => setError(null), 4000);
    };

    socket.on('connect', onConnect);
    socket.on('room:sync', onSync);
    socket.on('room:error', onError);
    return () => {
      socket.off('connect', onConnect);
      socket.off('room:sync', onSync);
      socket.off('room:error', onError);
    };
  }, []);

  return { payload, myId, error };
}