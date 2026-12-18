// Curated 5-Player Mafia Banter Scenarios for "Read the Room (Mafia Drill)"
// Every case has exactly 2 Mafia and 3 Town players with fair, logical tells.

export interface DrillPlayer {
  id: string;
  name: string;
  role: 'MAFIA' | 'DOCTOR' | 'DETECTIVE' | 'CIVILIAN';
}

export interface BanterLine {
  playerId: string;
  text: string;
}

export interface ReadRoomCase {
  id: string;
  title: string;
  tacticTag: string;
  dawnReport: string;
  players: [DrillPlayer, DrillPlayer, DrillPlayer, DrillPlayer, DrillPlayer];
  round1: BanterLine[];
  round2: BanterLine[];
  breakdown: string;
}

export const READ_THE_ROOM_CASES: ReadRoomCase[] = [
  {
    id: 'double-doctor',
    title: 'The Double Doctor Clash',
    tacticTag: 'Fake Counter-Claim + Partner Deflection',
    dawnReport:
      'Dawn Report: Mafia attacked Aarav last night, but the lone Doctor saved him! (Only 1 Doctor is in this lobby.)',
    players: [
      { id: 'p1', name: 'Aarav', role: 'CIVILIAN' },
      { id: 'p2', name: 'Kabir', role: 'MAFIA' },
      { id: 'p3', name: 'Meera', role: 'DOCTOR' },
      { id: 'p4', name: 'Riya', role: 'MAFIA' },
      { id: 'p5', name: 'Dev', role: 'CIVILIAN' },
    ],
    round1: [
      { playerId: 'p1', text: 'Whoa I almost died last night—thank you Doctor! Also Kabir has been dead quiet.' },
      { playerId: 'p2', text: 'Chill bro, I am literally the Doctor. I protected Dev last night.' },
      { playerId: 'p3', text: 'Hold up! I’m the REAL Doctor—I healed Aarav last night! Kabir is faking!' },
      { playerId: 'p4', text: 'Don’t get distracted by Meera vs Kabir, Aarav is pushing way too hard. Vote Aarav!' },
      { playerId: 'p5', text: 'Wait... why would Mafia attack Aarav if Aarav is Mafia? Meera matches the Dawn Report.' },
    ],
    round2: [
      { playerId: 'p2', text: 'Meera is obviously lying! Riya is right, Aarav and Meera are teaming.' },
      { playerId: 'p3', text: 'Kabir, if you healed Dev, how did Aarav survive the Mafia attack? Make it make sense.' },
      { playerId: 'p4', text: 'Stop overthinking, just vote out Aarav first and check Kabir later!' },
      { playerId: 'p1', text: 'Riya is desperately trying to save Kabir by voting the one player confirmed attacked.' },
      { playerId: 'p5', text: 'Locked in—Kabir faked Doctor and Riya shielded him immediately.' },
    ],
    breakdown:
      'Kabir claimed Doctor on Dev, contradicting the Dawn Report save on Aarav. Riya immediately deflected votes onto Aarav (who was attacked by Mafia) to shield her partner Kabir.',
  },
  {
    id: 'ghost-vote',
    title: 'The Public Vote Amnesia',
    tacticTag: 'Lying About Public Logs + Blind Vouch',
    dawnReport:
      'Dawn Report: Yesterday Town voted out Tara (Innocent Civilian). No Detective is alive in this round.',
    players: [
      { id: 'p1', name: 'Vikram', role: 'CIVILIAN' },
      { id: 'p2', name: 'Zoya', role: 'MAFIA' },
      { id: 'p3', name: 'Rohan', role: 'CIVILIAN' },
      { id: 'p4', name: 'Ananya', role: 'CIVILIAN' },
      { id: 'p5', name: 'Siddharth', role: 'MAFIA' },
    ],
    round1: [
      { playerId: 'p1', text: 'My bad on Tara guys, I only switched my vote because Zoya swore Tara was Mafia.' },
      { playerId: 'p2', text: 'What?! I didn’t even vote for Tara! I abstained yesterday, check again!' },
      { playerId: 'p3', text: 'Bro you literally locked the very first vote on Tara with 10 seconds left.' },
      { playerId: 'p4', text: 'Confirmed, I saw Zoya’s name on Tara too. Why lie about a public vote?' },
      { playerId: 'p5', text: 'Leave Zoya alone! Rohan is twisting things to frame people—vote Rohan!' },
    ],
    round2: [
      { playerId: 'p2', text: 'Okay maybe I misclicked Tara, whatever. Siddharth is 100% clean though, trust me.' },
      { playerId: 'p5', text: 'Yeah Zoya just misclicked, let’s stop wasting time and vote Rohan or Vikram.' },
      { playerId: 'p1', text: 'Hold on—there’s no Detective alive. How is Zoya "100% sure" Siddharth is clean?' },
      { playerId: 'p3', text: 'Classic Mafia slip: lied about her vote, then blindly vouched for her partner.' },
      { playerId: 'p4', text: 'Zero doubt left. Zoya and Siddharth are the duo.' },
    ],
    breakdown:
      'Zoya got caught lying about her public vote on Tara, Siddharth jumped in aggressively to shield her, and Zoya slipped by vouching Siddharth as "100% clean" with no Detective info.',
  },
  {
    id: 'detective-trap',
    title: 'The Detective Counter-Claim',
    tacticTag: 'Dawn Contradiction + Panic Rush',
    dawnReport:
      'Dawn Report: Last night the lone Detective investigated Nisha (result kept secret).',
    players: [
      { id: 'p1', name: 'Kavya', role: 'DETECTIVE' },
      { id: 'p2', name: 'Arjun', role: 'MAFIA' },
      { id: 'p3', name: 'Nisha', role: 'CIVILIAN' },
      { id: 'p4', name: 'Harsh', role: 'MAFIA' },
      { id: 'p5', name: 'Pooja', role: 'CIVILIAN' },
    ],
    round1: [
      { playerId: 'p1', text: 'I’m Detective. I checked Nisha last night—she came back VERIFIED INNOCENT.' },
      { playerId: 'p2', text: 'Fake! I’m the real Detective and I scanned Harsh last night—Harsh is innocent!' },
      { playerId: 'p3', text: 'Wait a minute... the Dawn Report literally said the Detective scanned ME, not Harsh!' },
      { playerId: 'p4', text: 'Maybe the report glitched? Either way Kavya is acting super sus, vote Kavya right now!' },
      { playerId: 'p5', text: 'Arjun didn’t even match the Dawn Report, and Harsh is panicking to push Kavya.' },
    ],
    round2: [
      { playerId: 'p2', text: 'Oh I meant I scanned Nisha on Night 0! Harsh is just my gut read!' },
      { playerId: 'p1', text: 'There is no Night 0 scan in Mafia bro 😂 And look how fast Harsh rushed my vote.' },
      { playerId: 'p4', text: 'Just trust Arjun and lock Kavya before the timer runs out!' },
      { playerId: 'p3', text: 'Kavya’s scan matches Dawn. Arjun faked Detective to clear his partner Harsh.' },
      { playerId: 'p5', text: 'Easiest double catch of the night.' },
    ],
    breakdown:
      'Arjun fake-claimed Detective to clear Harsh, forgetting that Dawn confirmed Nisha was the scanned target. Harsh immediately rushed a panic vote on Kavya.',
  },
  {
    id: 'fake-jester',
    title: 'The Phantom Jester Excuse',
    tacticTag: 'Coordinated Fake Narrative',
    dawnReport:
      'Dawn Report: Classic Mafia (Chaos Mods OFF — no Jester). Victim’s Last Will: "Check Nikhil, he froze when asked his role."',
    players: [
      { id: 'p1', name: 'Diya', role: 'CIVILIAN' },
      { id: 'p2', name: 'Nikhil', role: 'MAFIA' },
      { id: 'p3', name: 'Tanya', role: 'MAFIA' },
      { id: 'p4', name: 'Samar', role: 'CIVILIAN' },
      { id: 'p5', name: 'Aman', role: 'CIVILIAN' },
    ],
    round1: [
      { playerId: 'p1', text: 'Guys read the Last Will! The victim literally pointed straight at Nikhil.' },
      { playerId: 'p2', text: 'Bro don’t fall for it—that’s obviously a Secret Jester bait! Vote Diya instead.' },
      { playerId: 'p3', text: 'So true, there’s definitely a Jester messing with us. Ignore that Last Will!' },
      { playerId: 'p4', text: 'Wait... look at the room settings. Chaos Mods are OFF. There is NO Jester!' },
      { playerId: 'p5', text: 'Caught in 4K! Why did Nikhil and Tanya both invent the exact same fake Jester story?' },
    ],
    round2: [
      { playerId: 'p2', text: 'Okay fine no Jester, maybe the victim guessed randomly! Tanya is still Town though.' },
      { playerId: 'p3', text: 'Stop tunneling Nikhil, Samar is the one twisting our words.' },
      { playerId: 'p1', text: 'Both of you pushed the same imaginary Jester excuse and now you’re backing each other.' },
      { playerId: 'p4', text: 'Textbook Mafia duo panic when their cover story breaks.' },
      { playerId: 'p5', text: 'Locking Nikhil and Tanya without a second thought.' },
    ],
    breakdown:
      'Both Nikhil and Tanya echoed the same impossible "Jester trap" excuse in a Classic lobby with Chaos Mods disabled, then pivoted to defending each other.',
  },
  {
    id: 'pocket-duo',
    title: 'The Instant Pocket Pivot',
    tacticTag: 'Convenient Kill + Obedient Partner',
    dawnReport:
      'Dawn Report: The player who strongly accused Ishita yesterday was eliminated overnight.',
    players: [
      { id: 'p1', name: 'Kriti', role: 'CIVILIAN' },
      { id: 'p2', name: 'Ishita', role: 'MAFIA' },
      { id: 'p3', name: 'Varun', role: 'MAFIA' },
      { id: 'p4', name: 'Om', role: 'CIVILIAN' },
      { id: 'p5', name: 'Yash', role: 'CIVILIAN' },
    ],
    round1: [
      { playerId: 'p1', text: 'The one player accusing Ishita yesterday got wiped overnight. Way too convenient.' },
      { playerId: 'p2', text: 'Classic framing! Obviously the real Mafia killed them just to make me look guilty!' },
      { playerId: 'p3', text: '100% agree with Ishita. Framing happens all the time—let’s vote Kriti right now.' },
      { playerId: 'p4', text: 'Hold on Varun, you haven’t questioned anyone except the player suspecting Ishita.' },
      { playerId: 'p5', text: 'And Ishita didn’t even name a suspect—she waited for Varun to push Kriti.' },
    ],
    round2: [
      { playerId: 'p2', text: 'Fine, I think Om is Mafia! Varun, back me up on Om.' },
      { playerId: 'p3', text: 'Yep, definitely Om. Kriti and Om are working together.' },
      { playerId: 'p1', text: 'She literally just ordered Varun to switch targets and he obeyed in two seconds 💀' },
      { playerId: 'p4', text: 'Zero hesitation, instant pocket sync between Ishita and Varun.' },
      { playerId: 'p5', text: 'Easiest read in the lobby—Ishita and Varun.' },
    ],
    breakdown:
      'Ishita dodged naming suspects until pressured, then directed Varun to pivot from Kriti to Om—and Varun flipped instantly on command.',
  },
  {
    id: 'night-slip',
    title: 'The Night-Timer Slip',
    tacticTag: 'Impossible Night Knowledge + Blind Defense',
    dawnReport:
      'Dawn Report: Priya survived a Mafia attack thanks to the Doctor. Neither Priya nor the Doctor has spoken yet.',
    players: [
      { id: 'p1', name: 'Priya', role: 'CIVILIAN' },
      { id: 'p2', name: 'Karan', role: 'MAFIA' },
      { id: 'p3', name: 'Sneha', role: 'DOCTOR' },
      { id: 'p4', name: 'Rhea', role: 'MAFIA' },
      { id: 'p5', name: 'Aditya', role: 'CIVILIAN' },
    ],
    round1: [
      { playerId: 'p1', text: 'I survived! Huge shoutout to whoever healed me—let’s figure out who attacked.' },
      { playerId: 'p2', text: 'Haha yeah, I bet the Doctor swapped onto Priya in the last 3 seconds of the timer!' },
      { playerId: 'p3', text: 'Wait... I AM the Doctor and I did click Priya at 3 seconds left. Wait—how did Karan guess the timer, and why did he bring up the attack speed?!' },
      { playerId: 'p4', text: 'He’s clearly joking! Sneha is fake-claiming Doctor to bait us—vote Sneha!' },
      { playerId: 'p5', text: 'Nobody else claimed Doctor, Rhea! Why are you attacking the uncontested Doctor to save Karan?' },
    ],
    round2: [
      { playerId: 'p2', text: 'Chill it was just a joke, Rhea is 100% innocent—focus on Aditya and Sneha.' },
      { playerId: 'p4', text: 'Yeah Karan always jokes like that, stop tunneling him and vote Aditya!' },
      { playerId: 'p1', text: 'Notice how Rhea jumped on the uncontested Doctor and both of them only accuse whoever questions Karan.' },
      { playerId: 'p3', text: 'Uncontested Doctor vs two people aggressively vouching each other.' },
      { playerId: 'p5', text: 'Case closed—Karan and Rhea are the syndicate.' },
    ],
    breakdown:
      'Rhea attacked Sneha (the uncontested Doctor) solely to defend Karan, and both Karan and Rhea mutually vouched while trying to vote out everyone questioning them.',
  },
];