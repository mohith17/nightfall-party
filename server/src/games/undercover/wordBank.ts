import { randomInt } from 'node:crypto';

export const UNDERCOVER_WORD_PAIRS: [string, string][] = [
  ['Biryani', 'Pulao'],
  ['Chai', 'Coffee'],
  ['Samosa', 'Kachori'],
  ['Paneer Tikka', 'Chicken Tikka'],
  ['Dosa', 'Uttapam'],
  ['Golgappa', 'Dahi Puri'],
  ['Gulab Jamun', 'Rasgulla'],
  ['Maggi', 'Yippee Noodles'],
  ['Idli', 'Medu Vada'],
  ['Paratha', 'Naan'],
  ['Momos', 'Spring Rolls'],
  ['Cold Coffee', 'Chocolate Milkshake'],
  ['Pizza', 'Burger'],
  ['Lassi', 'Buttermilk'],
  ['Jalebi', 'Imarti'],
  ['Cricket', 'Baseball'],
  ['Virat Kohli', 'MS Dhoni'],
  ['IPL', 'World Cup'],
  ['Badminton', 'Tennis'],
  ['Football', 'Basketball'],
  ['Chess', 'Ludo'],
  ['Netflix', 'YouTube'],
  ['Instagram', 'Snapchat'],
  ['WhatsApp', 'Telegram'],
  ['Spotify', 'Apple Music'],
  ['Zomato', 'Swiggy'],
  ['Uber', 'Ola'],
  ['iPhone', 'Android'],
  ['Laptop', 'Tablet'],
  ['Earphones', 'Bluetooth Speaker'],
  ['Goa', 'Manali'],
  ['Beach', 'Swimming Pool'],
  ['Auto Rickshaw', 'Taxi Cab'],
  ['Metro Train', 'City Bus'],
  ['Hostel', 'PG'],
  ['Semester Exam', 'Viva'],
  ['Sunglasses', 'Reading Glasses'],
  ['Umbrella', 'Raincoat'],
  ['Pillow', 'Cushion'],
  ['Blanket', 'Hoodie'],
  ['Guitar', 'Violin'],
  ['Batman', 'Iron Man'],
  ['Harry Potter', 'Doctor Strange'],
  ['Gym', 'Yoga'],
  ['Alarm Clock', 'Phone Ringtone'],
  ['Candle', 'Flashlight'],
  ['Shampoo', 'Conditioner'],
  ['Perfume', 'Deodorant'],
  ['Gold', 'Silver'],
  ['Diamond', 'Pearl'],
  ['Lion', 'Tiger'],
  ['Dog', 'Wolf'],
  ['Sun', 'Moon'],
  ['Ocean', 'River'],
  ['Wedding', 'Birthday Party'],
];

export function pickWordPair(): { civilianWord: string; undercoverWord: string } {
  const pair = UNDERCOVER_WORD_PAIRS[randomInt(0, UNDERCOVER_WORD_PAIRS.length)];
  // Randomly swap which word goes to Civilians vs Undercover so pairs stay unpredictable
  if (randomInt(0, 2) === 0) {
    return { civilianWord: pair[0], undercoverWord: pair[1] };
  }
  return { civilianWord: pair[1], undercoverWord: pair[0] };
}