// Curated Desi & Pop-Culture Word Bank for Daily Desi Word Pulse

export interface WordPulseTarget {
  id: string;
  word: string;
  aliases: string[];
  category: string;
  hints: [string, string, string]; // Progressive clues unlocked on tap
  scorching: string[]; // 82% - 96% closeness
  warm: string[];      // 52% - 78% closeness
  cool: string[];      // 28% - 48% closeness
}

export const WORD_PULSE_BANK: WordPulseTarget[] = [
  {
    id: 'biryani',
    word: 'Biryani',
    aliases: ['hyderabadi biryani', 'dum biryani', 'chicken biryani'],
    category: 'Food',
    hints: ['Served in handis or huge pots at weddings.', 'Spiced basmati rice layered with saffron and meat or veggies.', 'Always sparks a debate over whether elaichi belongs inside.'],
    scorching: ['pulao', 'rice', 'raita', 'saffron', 'hyderabad', 'dum', 'masala', 'basmati', 'chicken', 'mutton', 'kebab', 'salan', 'elaichi'],
    warm: ['food', 'dinner', 'curry', 'paneer', 'naan', 'roti', 'thali', 'spicy', 'feast', 'restaurant', 'zomato', 'swiggy', 'lunch', 'dal'],
    cool: ['eat', 'kitchen', 'plate', 'cook', 'taste', 'hotel', 'party', 'wedding', 'chai', 'samosa', 'dosa', 'pizza'],
  },
  {
    id: 'chai',
    word: 'Chai',
    aliases: ['masala chai', 'tea', 'cutting chai', 'adrak chai'],
    category: 'Drink',
    hints: ['India’s unofficial fuel at 6 AM and 2 AM.', 'Served hot in kulhads or tiny cutting glasses.', 'Ginger, cardamom, milk, and sugar boiled together.'],
    scorching: ['tea', 'coffee', 'ginger', 'adrak', 'kulhad', 'milk', 'cup', 'tapri', 'cutting', 'biscuit', 'parle', 'elaichi', 'kettle'],
    warm: ['drink', 'hot', 'morning', 'rain', 'monsoon', 'samosa', 'pakora', 'cafe', 'sugar', 'mug', 'break', 'caffeine', 'filter'],
    cool: ['water', 'glass', 'kitchen', 'evening', 'friends', 'gossip', 'hostel', 'stall', 'cold', 'lassi'],
  },
  {
    id: 'ipl',
    word: 'IPL',
    aliases: ['indian premier league', 'tata ipl'],
    category: 'Sports',
    hints: ['Takes over Indian TV screens every summer.', 'Two months of night matches, auctions, and super overs.', 'CSK, MI, RCB, and SRH fans argue over this non-stop.'],
    scorching: ['cricket', 'csk', 'rcb', 'mi', 'srh', 'kkr', 'dhoni', 'kohli', 'rohit', 't20', 'trophy', 'auction', 'stadium', 'six'],
    warm: ['sport', 'match', 'bat', 'ball', 'wicket', 'bowler', 'captain', 'india', 'summer', 'dream11', 'jiocinema', 'final', 'team'],
    cool: ['game', 'tv', 'win', 'crowd', 'jersey', 'night', 'fan', 'score', 'play', 'football'],
  },
  {
    id: 'maggi',
    word: 'Maggi',
    aliases: ['maggi noodles', 'maggie'],
    category: 'Food',
    hints: ['Claims to be ready in 2 minutes, always takes 8.', 'Every college hostel room has an electric kettle dedicated to this.', 'Tastes 10x better on a rainy hill-station trip.'],
    scorching: ['noodles', 'yippee', 'masala', 'kettle', 'hostel', '2 minutes', 'pasta', 'ramen', 'soup', 'yellow', 'packet', 'boiled'],
    warm: ['snack', 'midnight', 'hungry', 'hills', 'manali', 'shimla', 'cheese', 'egg', 'spicy', 'quick', 'food', 'chai'],
    cool: ['eat', 'bowl', 'fork', 'college', 'student', 'night', 'rain', 'kitchen', 'cook'],
  },
  {
    id: 'auto',
    word: 'Auto Rickshaw',
    aliases: ['auto', 'rickshaw', 'tuk tuk', 'autorickshaw'],
    category: 'Transport',
    hints: ['Three wheels, green-and-yellow paint, and legendary sharp turns.', 'The meter almost never works when it rains.', 'Booked via Uber, Ola, Rapido, or pure street hand-waving.'],
    scorching: ['rickshaw', 'cab', 'taxi', 'meter', 'ola', 'uber', 'rapido', 'driver', 'three wheeler', 'traffic', 'fare', 'horn'],
    warm: ['road', 'ride', 'commute', 'city', 'street', 'bus', 'metro', 'bike', 'car', 'travel', 'station', 'wheel'],
    cool: ['go', 'trip', 'late', 'rain', 'india', 'money', 'cash', 'upi', 'move'],
  },
  {
    id: 'monsoon',
    word: 'Monsoon',
    aliases: ['rain', 'barish', 'rainy season'],
    category: 'Nature',
    hints: ['Turns city roads into rivers and makes pakoras mandatory.', 'Arrives across India between June and September.', 'Smells like wet earth (petrichor) and causes instant chai cravings.'],
    scorching: ['rain', 'umbrella', 'clouds', 'thunder', 'lightning', 'puddle', 'wet', 'storm', 'barish', 'pakora', 'raincoat', 'flood'],
    warm: ['weather', 'season', 'june', 'july', 'water', 'wind', 'cool', 'chai', 'sky', 'traffic', 'balcony', 'nature'],
    cool: ['summer', 'winter', 'day', 'night', 'outside', 'drive', 'music', 'window'],
  },
  {
    id: 'goa',
    word: 'Goa',
    aliases: ['north goa', 'south goa'],
    category: 'Travel',
    hints: ['The #1 WhatsApp group trip plan that gets cancelled 9 times out of 10.', 'Famous for beaches, rented scooters, and shacks.', 'India’s smallest state by area, biggest in party energy.'],
    scorching: ['beach', 'baga', 'calangute', 'scooty', 'shack', 'party', 'sunset', 'sea', 'trip', 'vacation', 'sand', 'ocean', 'club'],
    warm: ['travel', 'friends', 'plan', 'cancel', 'flight', 'train', 'hotel', 'resort', 'summer', 'pondicherry', 'manali', 'holiday'],
    cool: ['place', 'india', 'map', 'water', 'fun', 'music', 'night', 'photo', 'chill'],
  },
  {
    id: 'samosa',
    word: 'Samosa',
    aliases: ['aloo samosa', 'samosas'],
    category: 'Food',
    hints: ['Crispy golden triangle stuffed with spiced potato and peas.', 'Best friends with mint chutney, tamarind chutney, and evening chai.', 'Found at every college canteen and railway platform.'],
    scorching: ['kachori', 'pakora', 'chutney', 'potato', 'aloo', 'crispy', 'fried', 'chaat', 'vada', 'pav', 'canteen', 'snack'],
    warm: ['chai', 'evening', 'street food', 'spicy', 'tasty', 'plate', 'shop', 'stall', 'golgappa', 'jalebi', 'food'],
    cool: ['eat', 'hot', 'rain', 'friends', 'tea', 'break', 'oil', 'triangle'],
  },
  {
    id: 'metro',
    word: 'Metro',
    aliases: ['metro train', 'delhi metro', 'hyderabad metro'],
    category: 'Transport',
    hints: ['Air-conditioned escape from bumper-to-bumper city traffic.', 'Tap your smart card or QR ticket at the gate.', 'Announces "Doors will open on the left" every few minutes.'],
    scorching: ['train', 'station', 'platform', 'ticket', 'card', 'track', 'rail', 'coach', 'commute', 'delhi', 'hyderabad', 'bangalore'],
    warm: ['travel', 'traffic', 'city', 'bus', 'auto', 'office', 'college', 'fast', 'ac', 'crowd', 'seat', 'ride'],
    cool: ['transport', 'work', 'morning', 'evening', 'door', 'line', 'map', 'time'],
  },
  {
    id: 'upi',
    word: 'UPI',
    aliases: ['gpay', 'phonepe', 'paytm', 'qr code'],
    category: 'Tech',
    hints: ['Lets you pay ₹10 for chai without carrying a single coin.', 'Every street stall hangs a plastic QR standee for this.', 'Followed by a tiny speaker box announcing "Paytm par bees rupaye prapt hue!"'],
    scorching: ['gpay', 'phonepe', 'paytm', 'qr', 'scan', 'payment', 'money', 'bank', 'pin', 'cashless', 'rupees', 'wallet'],
    warm: ['phone', 'app', 'shop', 'transfer', 'send', 'india', 'digital', 'cash', 'bill', 'split', 'online', 'fast'],
    cool: ['tech', 'mobile', 'buy', 'store', 'card', 'atm', 'finance', 'internet'],
  },
  {
    id: 'hostel',
    word: 'Hostel',
    aliases: ['dorm', 'pg', 'college hostel'],
    category: 'Life',
    hints: ['Where 3 AM Maggi, LAN gaming, and birthday bumps happen.', 'Features strict wardens, shared corridors, and questionable mess food.', 'Roommates turn into lifelong friends here.'],
    scorching: ['roommate', 'warden', 'mess', 'pg', 'dorm', 'college', 'bunk', 'maggi', 'campus', 'corridor', 'ragging', 'curfew'],
    warm: ['student', 'exam', 'night', 'friends', 'study', 'kettle', 'laundry', 'bed', 'room', 'building', 'engineering'],
    cool: ['stay', 'home', 'life', 'sleep', 'fun', 'late', 'food', 'gate'],
  },
  {
    id: 'dosa',
    word: 'Dosa',
    aliases: ['masala dosa', 'ghee roast', 'plain dosa'],
    category: 'Food',
    hints: ['Paper-thin golden South Indian crepe made from fermented batter.', 'Never complete without coconut chutney and hot sambar.', 'Comes in Masala, Mysore, Rava, and Ghee Roast avatars.'],
    scorching: ['idli', 'sambar', 'chutney', 'uttapam', 'vada', 'masala', 'crispy', 'ghee', 'batter', 'south indian', 'tiffin', 'coconut'],
    warm: ['breakfast', 'filter coffee', 'hotel', 'udupi', 'plate', 'food', 'rice', 'dal', 'potato', 'tasty', 'morning'],
    cool: ['eat', 'hot', 'pan', 'kitchen', 'lunch', 'dinner', 'restaurant', 'spicy'],
  },
];

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

export function scoreWordPulseGuess(
  rawGuess: string,
  target: WordPulseTarget
): { score: number; label: string; isWin: boolean } {
  const g = normalize(rawGuess);
  const t = normalize(target.word);

  if (g === t || target.aliases.some((a) => normalize(a) === g)) {
    return { score: 100, label: '🎯 BULLSEYE!', isWin: true };
  }

  // Direct semantic tier matches (deterministic position-based variation inside each band)
  const sIdx = target.scorching.findIndex((w) => g.includes(normalize(w)) || normalize(w).includes(g));
  if (sIdx !== -1) {
    const score = 95 - (sIdx % 12);
    return { score, label: '🔥 Scorching', isWin: false };
  }

  const wIdx = target.warm.findIndex((w) => g.includes(normalize(w)) || normalize(w).includes(g));
  if (wIdx !== -1) {
    const score = 77 - (wIdx % 18);
    return { score, label: '🟠 Getting Warm', isWin: false };
  }

  const cIdx = target.cool.findIndex((w) => g.includes(normalize(w)) || normalize(w).includes(g));
  if (cIdx !== -1) {
    const score = 48 - (cIdx % 16);
    return { score, label: '🟡 Lukewarm', isWin: false };
  }

  // Consistent deterministic fallback based on shared letters + hash so unrelated guesses stay cold
  let shared = 0;
  const gSet = new Set(g.replace(/\s/g, ''));
  for (const ch of new Set(t.replace(/\s/g, ''))) {
    if (gSet.has(ch)) shared++;
  }
  let hash = 0;
  for (let i = 0; i < g.length; i++) hash = (hash * 31 + g.charCodeAt(i)) | 0;
  const base = 7 + (Math.abs(hash) % 14) + Math.min(8, shared * 2);
  const clamped = Math.min(29, base);
  return { score: clamped, label: clamped >= 20 ? '🧊 Chilly' : '❄️ Freezing', isWin: false };
}