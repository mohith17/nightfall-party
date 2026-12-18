import { useEffect } from 'react';
import { socket } from '../socket/socketClient';
import { getPlayerToken } from '../socket/playerSession';
import { supabase } from './supabaseClient';

export function AuthSocketBridge() {
  useEffect(() => {
    if (!supabase) return;

    let currentToken: string | null = null;
    const sendIdentity = () => {
      if (socket.connected && currentToken) {
        socket.emit('auth:identify', {
          accessToken: currentToken,
          playerToken: getPlayerToken(),
        });
      }
    };

    void supabase.auth.getSession().then(({ data }) => {
      currentToken = data.session?.access_token ?? null;
      sendIdentity();
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      currentToken = session?.access_token ?? null;
      if (socket.connected) {
        socket.emit('auth:identify', {
          accessToken: currentToken,
          playerToken: getPlayerToken(),
        });
      }
    });

    socket.on('connect', sendIdentity);
    return () => {
      sub.subscription.unsubscribe();
      socket.off('connect', sendIdentity);
    };
  }, []);

  return null;
}