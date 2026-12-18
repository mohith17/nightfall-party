// Curated Midnight Alibi Daily Detective Cases (airtight 1-contradiction logic)

export interface AlibiSuspect {
  id: string;
  name: string;
  role: string;
  alibi: string;
}

export interface AlibiCase {
  id: string;
  title: string;
  crimeSummary: string;
  evidence: [string, string]; // Two verified timestamps/facts
  suspects: [AlibiSuspect, AlibiSuspect, AlibiSuspect, AlibiSuspect];
  culpritId: string;
  explanation: string;
}

export const ALIBI_CASES: AlibiCase[] = [
  {
    id: 'hostel-biryani',
    title: 'The Midnight Hostel Biryani Heist',
    crimeSummary: 'Someone raided the 4th-floor mess fridge and vanished with the last Hyderabadi biryani tray at 11:42 PM.',
    evidence: [
      '⚡ Hostel power cut shut down all elevators & corridor lights from 11:30 PM to 11:50 PM.',
      '🌧️ Heavy rain locked the rooftop terrace door automatically at 11:15 PM.',
    ],
    suspects: [
      { id: 'a', name: 'Rohan', role: 'Room 402', alibi: 'I took the stairs down to the security gate at 11:38 PM to pick up my Swiggy order.' },
      { id: 'b', name: 'Meera', role: 'Room 409', alibi: 'I was on my phone hotspot in my room using my laptop battery from 11:25 PM onwards.' },
      { id: 'c', name: 'Kabir', role: 'Room 204', alibi: 'Couldn’t be me — I rode the 4th-floor elevator down to the ground floor at 11:41 PM.' },
      { id: 'd', name: 'Ananya', role: 'Room 411', alibi: 'I was studying with my rechargeable desk lamp since 11:10 PM and never left my desk.' },
    ],
    culpritId: 'c',
    explanation: 'Kabir claims he rode the elevator at 11:41 PM, right in the middle of the 11:30–11:50 PM blackout.',
  },
  {
    id: 'leaked-paper',
    title: 'The 2 AM Dean’s Office Leak',
    crimeSummary: 'The final exam paper was photographed off the Dean’s desk at 2:12 AM.',
    evidence: [
      '📡 Campus Wi-Fi underwent scheduled maintenance (zero internet) from 2:00 AM to 2:25 AM.',
      '🚪 Main Library swipe gate sealed shut at 1:45 AM — nobody could enter after that.',
    ],
    suspects: [
      { id: 'a', name: 'Vikram', role: 'Lab TA', alibi: 'I entered the Main Library at 1:30 AM and read printed textbooks until 3:00 AM.' },
      { id: 'b', name: 'Tara', role: 'Class Rep', alibi: 'I was downloading lecture PDFs on Campus Wi-Fi in the courtyard at 2:14 AM.' },
      { id: 'c', name: 'Dev', role: 'Night Guard', alibi: 'I walked the outer parking perimeter from 2:00 AM to 2:30 AM with my torch.' },
      { id: 'd', name: 'Sanya', role: 'Student', alibi: 'I was asleep in my dorm with my phone on Airplane Mode since 1:00 AM.' },
    ],
    culpritId: 'b',
    explanation: 'Tara claims she downloaded PDFs on Campus Wi-Fi at 2:14 AM, when Campus Wi-Fi was completely offline (2:00–2:25 AM).',
  },
  {
    id: 'studio-master',
    title: 'The Deleted Indie Album Track',
    crimeSummary: 'The band’s unreleased master track was deleted from Studio B’s Mac at 10:18 PM.',
    evidence: [
      '🔊 Soundproof Studio B door auto-locks from outside; keycard logs show only 1 swipe at 10:15 PM.',
      '☕ The café across the street closed its shutter and turned off its UPI terminal at 9:45 PM.',
    ],
    suspects: [
      { id: 'a', name: 'Aarav', role: 'Drummer', alibi: 'I was grabbing an iced latte and paying via UPI at the café across the street at 10:10 PM.' },
      { id: 'b', name: 'Nisha', role: 'Vocalist', alibi: 'I was warming up in Studio A with my acoustic guitar from 9:50 PM to 10:30 PM.' },
      { id: 'c', name: 'Karan', role: 'Producer', alibi: 'I left the building at 9:30 PM and texted the group from my metro ride home.' },
      { id: 'd', name: 'Zoya', role: 'Bassist', alibi: 'I was tuning my bass in the lounge hallway waiting for our manager since 10:00 PM.' },
    ],
    culpritId: 'a',
    explanation: 'Aarav claims he paid via UPI at the café at 10:10 PM, 25 minutes after the café closed and shut off its terminal.',
  },
  {
    id: 'wedding-ring',
    title: 'The Vanishing Sangeet Ring',
    crimeSummary: 'The groom’s custom ring vanished from the green room table at 9:22 PM.',
    evidence: [
      '🎤 The DJ played nonstop Punjabi tracks from 9:00 PM to 9:40 PM while the main lawn lights stayed dimmed.',
      '🌧️ Sudden drizzle forced the outdoor food stalls to shut down at 9:05 PM.',
    ],
    suspects: [
      { id: 'a', name: 'Chacha Ji', role: 'Uncle', alibi: 'I stayed inside the banquet hall chatting with the caterer from 9:00 PM to 9:35 PM.' },
      { id: 'b', name: 'Riya', role: 'Cousin', alibi: 'I was dancing right near the DJ console under the dimmed lawn lights at 9:20 PM.' },
      { id: 'c', name: 'Siddharth', role: 'Best Man', alibi: 'I was waiting in line at the outdoor golgappa stall eating chaat at 9:22 PM.' },
      { id: 'd', name: 'Priya', role: 'Photographer', alibi: 'I was swapping my camera batteries inside the covered lobby from 9:15 PM to 9:28 PM.' },
    ],
    culpritId: 'c',
    explanation: 'Siddharth says he was eating at the outdoor golgappa stall at 9:22 PM, but outdoor food stalls closed at 9:05 PM due to rain.',
  },
  {
    id: 'startup-pitch',
    title: 'The Stolen Pitch Deck USB',
    crimeSummary: 'A rival copied the secret investor pitch deck from the 9th-floor boardroom at 8:05 PM.',
    evidence: [
      '🪪 All visitor badges automatically expire at 7:30 PM and cannot open turnstiles after that.',
      '🚇 The nearest metro station line paused service for signal checks from 7:50 PM to 8:20 PM.',
    ],
    suspects: [
      { id: 'a', name: 'Nikhil', role: 'Designer', alibi: 'I walked home in the rain after clocking out at 7:45 PM.' },
      { id: 'b', name: 'Ishita', role: 'Intern', alibi: 'I was riding the metro three stops away on my commute home at 8:05 PM.' },
      { id: 'c', name: 'Arjun', role: 'CTO', alibi: 'I was on a Zoom call from my 6th-floor desk from 7:40 PM to 8:30 PM.' },
      { id: 'd', name: 'Kavya', role: 'PM', alibi: 'I was eating dinner in the 5th-floor cafeteria with two engineers at 8:00 PM.' },
    ],
    culpritId: 'b',
    explanation: 'Ishita claims she was actively riding the metro at 8:05 PM during the 7:50–8:20 PM signal pause.',
  },
  {
    id: 'cricket-bat',
    title: 'The Cracked Match-Day Bat',
    crimeSummary: 'The captain’s signed English willow bat was swapped with a cracked dummy at 6:48 AM.',
    evidence: [
      '🔒 The stadium dressing room was unlocked by the groundsman at 6:30 AM sharp.',
      '🌫️ Dense morning fog cancelled all flight landings and closed the rooftop viewing deck until 7:30 AM.',
    ],
    suspects: [
      { id: 'a', name: 'Varun', role: 'Opener', alibi: 'I was jogging laps around the lower practice track from 6:20 AM to 7:00 AM.' },
      { id: 'b', name: 'Harsh', role: 'Spinner', alibi: 'I was stretching inside the indoor gym basement at 6:45 AM.' },
      { id: 'c', name: 'Yash', role: 'Wicketkeeper', alibi: 'I was sipping chai on the rooftop viewing deck watching the sunrise at 6:50 AM.' },
      { id: 'd', name: 'Aman', role: 'Coach', alibi: 'I arrived at the main parking lot at 6:55 AM after stopping for breakfast.' },
    ],
    culpritId: 'c',
    explanation: 'Yash claims he watched the sunrise on the rooftop viewing deck at 6:50 AM, while it was locked in dense fog until 7:30 AM.',
  },
  {
    id: 'cafe-tipjar',
    title: 'The Midnight Café Tip Jar',
    crimeSummary: 'The cash tip jar disappeared off the espresso counter at 11:12 PM.',
    evidence: [
      '📸 CCTV camera #2 in the back alley was offline, while the front register camera ran nonstop.',
      '🚰 Water supply to the café restroom was shut off for pipe repairs from 10:50 PM to 11:30 PM.',
    ],
    suspects: [
      { id: 'a', name: 'Diya', role: 'Barista', alibi: 'I was sweeping the patio tables outside in full view of the street at 11:10 PM.' },
      { id: 'b', name: 'Om', role: 'Regular', alibi: 'I was washing coffee off my hands under the restroom tap for five minutes at 11:12 PM.' },
      { id: 'c', name: 'Rehan', role: 'Musician', alibi: 'I was packing my guitar cables near the stage corner at 11:10 PM.' },
      { id: 'd', name: 'Tanya', role: 'Manager', alibi: 'I was counting delivery receipts inside the back office from 11:00 PM to 11:20 PM.' },
    ],
    culpritId: 'b',
    explanation: 'Om says he washed his hands under the restroom tap at 11:12 PM, when restroom water was shut off (10:50–11:30 PM).',
  },
  {
    id: 'gaming-lan',
    title: 'The Sabotaged LAN Finals PC',
    crimeSummary: 'Team Alpha’s main gaming rig had its GPU unplugged backstage at 4:25 PM.',
    evidence: [
      '🎮 Match 1 finished at 4:10 PM, followed by a 25-minute blackout of the arena’s food court billing system.',
      '🔒 The backstage AC unit broke at 4:00 PM, leaving the backstage hallway at a sweltering 37°C.',
    ],
    suspects: [
      { id: 'a', name: 'Rishi', role: 'Sniper', alibi: 'I stayed on stage adjusting my mouse sensitivity on the backup laptop at 4:25 PM.' },
      { id: 'b', name: 'Kriti', role: 'Caster', alibi: 'I was reviewing match replays at the commentary booth from 4:15 PM to 4:35 PM.' },
      { id: 'c', name: 'Samar', role: 'Sub Player', alibi: 'I just stood backstage enjoying the freezing cold AC breeze to cool off at 4:24 PM.' },
      { id: 'd', name: 'Pooja', role: 'Ref', alibi: 'I walked outside to the main foyer to greet the tournament sponsor at 4:20 PM.' },
    ],
    culpritId: 'c',
    explanation: 'Samar claims he was enjoying the freezing cold backstage AC at 4:24 PM, when the backstage AC had been broken since 4:00 PM.',
  },
];