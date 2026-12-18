// Deterministic IST (UTC+5:30) Daily Puzzle Clock & Streak Helpers
// Everyone gets the exact same daily puzzle resetting cleanly at 12:00 AM IST.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const EPOCH_IST_DAY = Math.floor(Date.UTC(2026, 11, 1) / 86_400_000); // Dec 1, 2026 launch anchor

export function getIstDateInfo(): { dateKey: string; dayIndex: number; puzzleNumber: number } {
  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const yyyy = istNow.getUTCFullYear();
  const mm = String(istNow.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(istNow.getUTCDate()).padStart(2, '0');
  const dayIndex = Math.floor((Date.now() + IST_OFFSET_MS) / 86_400_000);

  return {
    dateKey: `${yyyy}-${mm}-${dd}`,
    dayIndex,
    puzzleNumber: Math.max(1, dayIndex - EPOCH_IST_DAY + 1),
  };
}

export function getYesterdayIstKey(): string {
  const istYesterday = new Date(Date.now() + IST_OFFSET_MS - 86_400_000);
  const yyyy = istYesterday.getUTCFullYear();
  const mm = String(istYesterday.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(istYesterday.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function updateDailyStreak(storagePrefix: string, dateKey: string): number {
  const lastKey = localStorage.getItem(`${storagePrefix}_last_win`);
  const prevStreak = Number(localStorage.getItem(`${storagePrefix}_streak`) ?? 0);
  if (lastKey === dateKey) return prevStreak;

  const nextStreak = lastKey === getYesterdayIstKey() ? prevStreak + 1 : 1;
  localStorage.setItem(`${storagePrefix}_last_win`, dateKey);
  localStorage.setItem(`${storagePrefix}_streak`, String(nextStreak));
  return nextStreak;
}

export function getDailyStreak(storagePrefix: string): number {
  const lastKey = localStorage.getItem(`${storagePrefix}_last_win`);
  const { dateKey } = getIstDateInfo();
  if (lastKey !== dateKey && lastKey !== getYesterdayIstKey()) return 0;
  return Number(localStorage.getItem(`${storagePrefix}_streak`) ?? 0);
}