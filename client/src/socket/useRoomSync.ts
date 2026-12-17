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
    };

    const onError = (msg: string) => {
      setError(msg);
      window.setTimeout(() => setError(null), 4000);
    };

    const onKicked = (reason: string) => {
      clearActiveRoom();
      setPayload(null);
      setError(reason);
      window.setTimeout(() => setError(null), 4000);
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