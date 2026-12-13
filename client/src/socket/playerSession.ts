const TOKEN_KEY = 'nightfall_player_token';
const ROOM_KEY = 'nightfall_active_room';
const NAME_KEY = 'nightfall_player_name';

function createToken(): string {
  return `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export function getPlayerToken(): string {
  let token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) {
    token = createToken();
    sessionStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

export function saveActiveRoom(code: string, name?: string): void {
  const cleanCode = code.trim().toUpperCase();
  if (cleanCode) sessionStorage.setItem(ROOM_KEY, cleanCode);
  else sessionStorage.removeItem(ROOM_KEY);

  if (name && name.trim()) {
    sessionStorage.setItem(NAME_KEY, name.trim());
  }
}

export function getSavedRoom(): { code: string; name: string } {
  return {
    code: sessionStorage.getItem(ROOM_KEY) ?? '',
    name: sessionStorage.getItem(NAME_KEY) ?? '',
  };
}

export function clearActiveRoom(): void {
  sessionStorage.removeItem(ROOM_KEY);
  sessionStorage.setItem(TOKEN_KEY, createToken());
}