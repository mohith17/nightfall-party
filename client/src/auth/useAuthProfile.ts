import { useCallback, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { SERVER_URL, socket } from '../socket/socketClient';
import { getPlayerToken } from '../socket/playerSession';
import { getStoredFlex, saveStoredFlex } from '../config/flexCatalog';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export interface CloudProfile {
  id: string;
  nickname: string;
  avatar_url: string | null;
  flex_aura: string;
  flex_title: string;
  unlocked_auras: string[];
  unlocked_titles: string[];
  is_plus?: boolean;
  pack_credits?: number;
  unlocked_packs?: string[];
  games_played: number;
  wins: number;
  win_streak: number;
  best_streak: number;
  mvp_awards: number;
}

export interface MatchHistoryRow {
  id: string;
  room_code: string;
  game_id: string;
  role: string;
  won: boolean;
  award_title: string;
  award_badge: string;
  speaking_seconds: number;
  sus_count: number;
  headline: string;
  played_at: string;
}

export function useAuthProfile() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CloudProfile | null>(null);
  const [history, setHistory] = useState<MatchHistoryRow[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadCloudData = useCallback(async (activeUser: User) => {
    if (!supabase) return;
    setLoading(true);
    try {
      const localFlex = getStoredFlex();
      const defaultName =
        (activeUser.user_metadata?.full_name as string | undefined)?.split(' ')[0] || 'Night Owl';
      const avatarUrl = (activeUser.user_metadata?.avatar_url as string | undefined) ?? null;

      await supabase.from('afterhours_profiles').upsert(
        {
          id: activeUser.id,
          nickname: defaultName,
          avatar_url: avatarUrl,
          flex_aura: localFlex.flexAura,
          flex_title: localFlex.flexTitle,
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );

      const [{ data: prof }, { data: hist }] = await Promise.all([
        supabase
          .from('afterhours_profiles')
          .select('*')
          .eq('id', activeUser.id)
          .maybeSingle<CloudProfile>(),
        supabase
          .from('afterhours_match_history')
          .select('*')
          .eq('user_id', activeUser.id)
          .order('played_at', { ascending: false })
          .limit(12),
      ]);

      if (prof) {
        setProfile(prof);
        saveStoredFlex(prof.flex_aura, prof.flex_title);
        if (!sessionStorage.getItem('nightfall_draft_name') && prof.nickname) {
          sessionStorage.setItem('nightfall_draft_name', prof.nickname);
        }
      }
      setHistory((hist as MatchHistoryRow[] | null) ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  const identifySocket = useCallback((accessToken: string | null) => {
    if (!socket.connected) return;
    socket.emit('auth:identify', { accessToken, playerToken: getPlayerToken() });
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      identifySocket(data.session?.access_token ?? null);
      if (data.session?.user) void loadCloudData(data.session.user);
      else setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      identifySocket(nextSession?.access_token ?? null);
      if (nextSession?.user) void loadCloudData(nextSession.user);
      else {
        setProfile(null);
        setHistory([]);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [identifySocket, loadCloudData]);

  useEffect(() => {
    const onConnect = () => identifySocket(session?.access_token ?? null);
    const onStatsUpdated = () => {
      if (user) void loadCloudData(user);
    };
    socket.on('connect', onConnect);
    socket.on('profile:statsUpdated', onStatsUpdated);
    return () => {
      socket.off('connect', onConnect);
      socket.off('profile:statsUpdated', onStatsUpdated);
    };
  }, [session?.access_token, user, identifySocket, loadCloudData]);

  const signInWithGoogle = async () => {
    if (!supabase) return;
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/profile` },
    });
    if (error) setAuthError(error.message);
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    identifySocket(null);
  };

  const saveCloudFlex = async (flexAura: string, flexTitle: string) => {
    saveStoredFlex(flexAura, flexTitle);
    if (socket.connected) socket.emit('player:updateFlex', { flexAura, flexTitle });
    if (!supabase || !user) return;
    setProfile((prev) => (prev ? { ...prev, flex_aura: flexAura, flex_title: flexTitle } : prev));
    await supabase
      .from('afterhours_profiles')
      .update({ flex_aura: flexAura, flex_title: flexTitle, updated_at: new Date().toISOString() })
      .eq('id', user.id);
  };

  const refreshProfile = useCallback(() => {
    if (user) void loadCloudData(user);
  }, [user, loadCloudData]);

  const claimPack = async (packItemId: string): Promise<{ ok: boolean; message?: string; error?: string }> => {
    if (!session?.access_token) {
      return { ok: false, error: 'Sign in with Google first to spend Pack Pick Credits.' };
    }
    const res = await fetch(`${SERVER_URL}/api/payments/claim-pack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ packItemId }),
    });
    const data = (await res.json()) as { ok: boolean; message?: string; error?: string };
    if (data.ok) refreshProfile();
    return data;
  };

  return {
    isSupabaseConfigured,
    user,
    profile,
    history,
    loading,
    authError,
    signInWithGoogle,
    signOut,
    saveCloudFlex,
    refreshProfile,
    claimPack,
  };
}