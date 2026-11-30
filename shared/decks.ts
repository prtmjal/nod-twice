// Couple Pass decks: extra cards that deepen the levels you already play. They never unlock a level on their own;
// level gates, ceilings and private votes work exactly as for the free deck. Same content rules as shared/content.ts:
// suggestive at most, never graphic, gender- and anatomy-neutral, every card passable.
// Status: first draft, awaiting review by an LGBTQ+ sex educator before launch.
import type { Card, Raw } from './content';
import type { DeckId } from './pass-info';
export type { DeckId };


export const DECKS: Record<DeckId, { name: string; blurb: string; cards: Record<number, Raw[]> }> = {
  distance: {
    name: 'Long distance',
    blurb: 'For nights on a video call, or when one of you is away.',
    cards: {
      1: [
        ["Show me the view from where you're sitting right now, then describe what I can't see.", 'Share', 'ld-view'],
        ["What did you eat today? Rate it out of ten and tell me who you'd rather have eaten it with.", 'Ask', 'ld-food'],
        ["Guess what's on my desk or bedside table right now. Then I'll show you.", 'Guess', 'ld-guess'],
        ['What time is it where you are, and what would we be doing together right now if we were in the same place?', 'Ask', 'ld-time'],
        ['Hold something from your room up to the camera. Your partner has twenty seconds to guess its story.', 'Guess', 'ld-object'],
        ['What is the weather doing where you are? Describe it like a forecast for my heart.', 'Share', 'ld-weather'],
        ['Name one thing you did today that you wish I had seen.', 'Ask', 'ld-seen'],
      ],
      2: [
        ['What is the hardest part of being apart this week, and what is one small thing that helped?', 'Ask', 'ld-hard'],
        ['Plan our next visit in five details: where, first meal, one thing to do, one thing to skip, one surprise.', 'Plan', 'ld-visit'],
        ["Tell me about a moment today when you thought of me. What set it off?", 'Share', 'ld-thought'],
        ['What do you miss about me that would surprise me?', 'Ask', 'ld-miss'],
        ['Which goodbye between us has been the hardest so far, and what would make the next one easier?', 'Ask', 'ld-goodbye'],
        ['Pick a film to start at the same moment this week. Each choose one snack to eat during it.', 'Plan', 'ld-film'],
        ['What is one habit of mine you have picked up since we have been apart?', 'Ask', 'ld-habit'],
      ],
      3: [
        ['Pick a song we both press play on at the same time. Watch each other listen, no talking.', 'Do', 'ld-song'],
        ["Describe the first ten seconds of our next hello at the airport or station. Be specific.", 'Share', 'ld-hello'],
        ['Send a voice note after this call that only plays tomorrow morning. Keep it short and sweet.', 'Note', 'ld-voice'],
        ['Hold your hand up to the camera. Your partner matches it. Stay like that for twenty seconds.', 'Do', 'ld-hands', 20],
        ['Each describe the bed or sofa you are on right now. Then describe the one you wish we were sharing.', 'Share', 'ld-sofa'],
        ['Close your eyes and listen to each other breathe for thirty seconds. Then say one word about how it felt.', 'Do', 'ld-breathe', 30],
        ['Tell me the first place you want to take me when we are together again, and what we do there.', 'Share', 'ld-first-place'],
      ],
      4: [
        ["Tell me, slowly, what you'd do in the first hour of our next night together. Keep it sweet; the details can wait.", 'Share', 'ld-first-hour'],
        ['Each say one thing you want to feel the next time we are in the same room. One word is enough.', 'Share', 'ld-feel'],
        ['Describe the outfit you want me to see you in at our next hello. One detail I should notice first.', 'Share', 'ld-outfit'],
        ['Whisper into the microphone what you will say when we finally close the door behind us.', 'Share', 'ld-door'],
        ['Say goodnight the way you would if I were lying next to you tonight. Take your time.', 'Share', 'ld-goodnight'],
      ],
    },
  },
  languages: {
    name: 'Love languages',
    blurb: 'Words, time, help, gifts and touch: find out which ones land.',
    cards: {
      1: [
        ['Which landed more this week: something I said, or something I did? Tell me what it was.', 'Ask', 'll-said-did'],
        ['Guess the small gift that costs almost nothing but would make my day. Then I tell you if you nailed it.', 'Guess', 'll-gift'],
        ['What is a chore you would love help with, and what would help sound like?', 'Ask', 'll-chore'],
        ['Describe a perfect hour of time together with no phones. Where are we?', 'Share', 'll-hour'],
        ['Which words from me would you like to hear more often? Teach me the exact sentence.', 'Ask', 'll-words'],
        ['Name a gift I once gave you that meant more than its price. Why that one?', 'Ask', 'll-gift-past'],
      ],
      2: [
        ['Rank these for you right now: kind words, time together, help, small gifts, touch. Then guess my ranking.', 'Guess', 'll-rank'],
        ['When you feel low, what do you want most from me: fixing, listening or distracting?', 'Ask', 'll-low'],
        ['Tell me one thing I do that you would never ask for, but always notice.', 'Appreciate', 'll-notice'],
        ['What did love look like in the home you grew up in? What do you want to keep, and what not?', 'Ask', 'll-home'],
        ['When do you feel most taken for granted? Say it plainly; your partner only says thank you.', 'Share', 'll-granted'],
        ['Which of my ways of showing love do you sometimes miss or misread? Give one example.', 'Ask', 'll-misread'],
        ['Guess how I would like to be cared for when I am ill. Then I correct you.', 'Guess', 'll-ill'],
      ],
      3: [
        ['Say three specific things you appreciate about me today. No repeats from last time.', 'Appreciate', 'll-three'],
        ['Plan a tiny act of service for tomorrow. Do not tell me what it is.', 'Plan', 'll-service'],
        ['What compliment from me would you keep thinking about all day?', 'Ask', 'll-compliment'],
        ['Write three words on a note that describe how you see your partner today. Swap notes.', 'Note', 'll-three-words'],
        ['Book thirty minutes of only-us time in both calendars this week. Name it something only you two get.', 'Plan', 'll-book'],
        ['Tell your partner about a time they made you feel chosen. Be specific about the moment.', 'Appreciate', 'll-chosen'],
      ],
      4: [
        ['Ask for the kind of touch that says "I love you" to you: a hand on the back, a hug, hair. Your partner offers it, or a version of it.', 'Do', 'll-touch'],
        ['Hold hands and take turns finishing: "I feel most loved by you when..." Three rounds each.', 'Share', 'll-loved'],
        ['A long hug for one minute. Whoever wants to can say one thing they need more of this month.', 'Do', 'll-hug', 60],
        ['Sit close. Each say one thing you would like your partner to do more of, using only kind words.', 'Share', 'll-more'],
        ['Rest your head on your partner for two minutes. The other gives the kind of touch they think you like best.', 'Do', 'll-rest', 120],
      ],
    },
  },
  slow: {
    name: 'Slow nights',
    blurb: 'Unhurried, goal-free closeness. Nothing has to lead anywhere.',
    cards: {
      4: [
        ['Lie side by side and match your breathing for two minutes. Then say what you noticed.', 'Do', 'sl-breath', 120],
        ['Trace a word on your partner\'s back with one finger. They guess it. Three words each.', 'Do', 'sl-trace'],
        ['Say one place you love being touched that is not obvious: an ear, a wrist, the back of the neck.', 'Share', 'sl-place'],
        ['Hold each other\'s faces gently and look for thirty seconds. Smile if you need to.', 'Do', 'sl-face', 30],
        ['Play one slow song. Sway together until it ends, no talking.', 'Do', 'sl-sway'],
        ['Rest your foreheads together for one minute. Breathe in when your partner breathes out.', 'Do', 'sl-forehead', 60],
        ['Name the most comforting sound you know. Tell your partner why it calms you.', 'Share', 'sl-sound'],
      ],
      5: [
        ['Three slow kisses, each one slower than the last. Then say which one you liked best.', 'Do', 'sl-three'],
        ['Whisper what you like about the way your partner kisses. Keep it to one sentence.', 'Share', 'sl-whisper'],
        ['Choose: slow, slower or slowest. Your partner sets the pace of the next minute by your choice.', 'Choose', 'sl-pace', 60],
        ['Describe the most relaxed you have ever felt with me. What made it work?', 'Ask', 'sl-relaxed'],
        ['Kiss your partner somewhere that is not the lips. They choose where the next one goes.', 'Do', 'sl-elsewhere'],
        ['Say one thing that helps you switch off after a long day. Your partner offers a version of it now.', 'Share', 'sl-switch-off'],
        ['Lie close in the dark for two minutes. Whisper one thing you like about this exact moment.', 'Do', 'sl-dark', 120],
      ],
      6: [
        ['Five minutes of no-goal touch each way. The receiver uses only three words: "more", "less", "stay".', 'Session', 'sl-session', 300],
        ['Lights low. Each pick one sense for tonight: sound, scent, touch or taste. Plan the next ten minutes around both.', 'Choose', 'sl-senses'],
        ['Warm your hands first. Slow shoulder and neck touch for three minutes; the receiver guides.', 'Session', 'sl-warm', 180],
        ['After this card, put the phones face down for ten minutes. Pick it back up only if you both want to.', 'Choose', 'sl-down'],
        ['Take turns giving a slow hand massage, three minutes each. The receiver says only "softer" or "firmer".', 'Session', 'sl-hands', 180],
        ['Choose: a long embrace, a slow kiss, or quiet stroking of the hair. Your partner picks next.', 'Choose', 'sl-choose'],
      ],
    },
  },
  future: {
    name: 'Us, next year',
    blurb: 'Dreams, plans and the small promises that shape the year ahead.',
    cards: {
      1: [
        ['What is one small thing you want us to do more of next year?', 'Ask', 'fu-more'],
        ['Name a place you want to visit together before the year ends. What is the first thing we do there?', 'Share', 'fu-place'],
        ['What is a skill you would love to learn next year? Guess mine first.', 'Guess', 'fu-skill'],
        ['Describe a perfect ordinary Sunday for us a year from now.', 'Share', 'fu-sunday'],
        ['What did this year teach you about us? One sentence each.', 'Ask', 'fu-taught'],
      ],
      2: [
        ['Pick one word for our year ahead. Explain your choice in one sentence.', 'Share', 'fu-word'],
        ['What is one thing you want to stop doing next year, and how can I help?', 'Ask', 'fu-stop'],
        ['Plan a tradition that is only ours: when it happens, what we do and what we call it.', 'Plan', 'fu-tradition'],
        ['Where do you see us living in five years? Describe the view from the window.', 'Share', 'fu-window'],
        ['What is a fear about the future you rarely say out loud? Your partner only listens.', 'Share', 'fu-fear'],
      ],
      3: [
        ['Make one promise for the coming year that is small enough to keep. Say it to your partner.', 'Share', 'fu-promise'],
        ['Write a one-line note to open together on this date next year. Seal it somewhere safe.', 'Note', 'fu-letter'],
        ['What adventure would you be scared but excited to try with me?', 'Ask', 'fu-adventure'],
        ['Describe the version of us you are most proud of becoming.', 'Share', 'fu-proud'],
        ['Choose one date night idea each for the next month. Put both in the calendar now.', 'Plan', 'fu-dates'],
      ],
    },
  },
  play: {
    name: 'Playful nights',
    blurb: 'Quick games, silly challenges and friendly rivalry for nights that need a laugh.',
    cards: {
      1: [
        ['Thirty-second challenge: list as many things as you can that we have in common. Then your partner goes.', 'Do', 'pl-common', 30],
        ['Impersonate your partner ordering a coffee. They rate it out of ten.', 'Do', 'pl-coffee'],
        ['Rock, paper, scissors, best of five. The winner picks the next card.', 'Choose', 'pl-rps'],
        ['Guess my most-used emoji. Show your phone to check.', 'Guess', 'pl-emoji'],
        ['Invent a secret handshake together in under a minute. Perform it twice.', 'Do', 'pl-handshake', 60],
      ],
      2: [
        ['Describe our first date as a film trailer, deep voice included.', 'Share', 'pl-trailer'],
        ['Staring contest. Whoever laughs first answers any light question the other asks.', 'Do', 'pl-stare'],
        ['Hum a song. Your partner has three guesses. Swap.', 'Guess', 'pl-hum'],
        ['Give each other a new nickname for tonight only. Use it for every remaining card.', 'Share', 'pl-nickname'],
      ],
      3: [
        ['Compliment battle: trade compliments until one of you blushes or runs out. Winner picks a small prize.', 'Appreciate', 'pl-battle'],
        ['Slow dance to a song your partner picks, even if it is the wrong tempo.', 'Do', 'pl-dance'],
        ['Draw your partner in thirty seconds without looking at the paper. Swap and judge.', 'Do', 'pl-draw', 30],
        ['Two truths and a wish: say two true things about tonight and one thing you wish would happen.', 'Guess', 'pl-wish'],
      ],
      4: [
        ['Winner of the last game asks for a kiss anywhere on the face. The loser chooses how slow.', 'Choose', 'pl-prize'],
        ['Whisper a dare for later tonight. Your partner can accept, swap it, or keep it for next time.', 'Choose', 'pl-dare'],
      ],
    },
  },
};

export const DECK_IDS = Object.keys(DECKS) as DeckId[];

/** Couple Pass cards by level, with stable ids ("p.<deck>.<level>.<n>") so progress and parking work as usual. */
export const PASS_DECK: Record<number, Card[]> = {};
for (let l = 1; l <= 8; l++) PASS_DECK[l] = [];
for (const d of DECK_IDS) for (const l in DECKS[d].cards) DECKS[d].cards[l].forEach((c, i) =>
  PASS_DECK[+l].push({ id: `p.${d}.${l}.${i}`, l: +l, text: String(c[0]), type: String(c[1]), topic: String(c[2]), t: Number(c[3] || 0) }));
export const PASS_CARD_COUNT = Object.values(PASS_DECK).reduce((a, b) => a + b.length, 0);
