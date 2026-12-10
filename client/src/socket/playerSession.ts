const TOKEN_KEY = 'nightfall_player_token';
const ROOM_KEY = 'nightfall_room_code';
const NAME_KEY = 'nightfall_player_name';

export function getPlayerToken(): string {
  let token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) {
    token = crypto.randomUUID();
    sessionStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

export function saveActiveRoom(code: string, playerName?: string): void {
  sessionStorage.setItem(ROOM_KEY, code.toUpperCase());
  if (playerName) sessionStorage.setItem(NAME_KEY, playerName);
}

export function getSavedRoom(): { code: string | null; name: string } {
  return {
    code: sessionStorage.getItem(ROOM_KEY),
    name: sessionStorage.getItem(NAME_KEY) ?? '',
  };
}

export function clearActiveRoom(): void {
  sessionStorage.removeItem(ROOM_KEY);
}