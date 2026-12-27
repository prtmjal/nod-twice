// Settings for the Nod Twice team. Everything a run needs to know that isn't a secret lives here.

export const SITE = process.env.SITE_URL || 'https://www.nodtwice.com';
export const PLAY = process.env.PLAY_URL || 'https://play.nodtwice.com';
export const PASS_URL = 'https://pritamjal.gumroad.com/l/couple-pass';
export const REPO = process.env.GITHUB_REPOSITORY || 'prtmjal/nod-twice';
export const OWNER_LOGIN = REPO.split('/')[0];

/** One model for every agent, so prompts and costs stay predictable. Change it with the TEAM_MODEL repo variable. */
export const MODEL = process.env.TEAM_MODEL || 'claude-opus-5-6';

/** Posts go live at this UTC time, picked for US evenings, when Instagram engagement peaks (6 to 11 PM local):
 * 02:00 UTC is 9 PM in New York and 6 PM in Los Angeles the evening before (10 PM and 7 PM in summer), and 7:30 AM in Kolkata. */
export const POST_TIME_UTC = '02:00';
/** Days between the run that makes a post and the day it goes live. Two days gives the founder at least 36 hours to stop it. */
export const LEAD_DAYS = 2;

/** Posting is on: the founder said yes to posts going out by themselves on Dec 27, 2026. Set the AUTO_POST repo
 * variable to "off" to go back to Buffer drafts only. */
export const autoPost = () => (process.env.AUTO_POST || 'on').trim().toLowerCase() !== 'off';

/** The critic's pass mark, out of 10. */
export const PASS_SCORE = 7;

/** When the critic rejects both drafts, the writer revises the better one with the critic's notes, up to this many times, until one passes. */
export const REWRITES = 4;

/** The Reddit scout is off: Reddit refuses requests from GitHub's servers and stopped giving out new API keys on
 * Oct 31, 2026. Set this to true only if the team gets Reddit API access (REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET). */
export const REDDIT_SCOUT = false;

export type FormatId = 'this-or-that' | 'more-likely' | 'closer-series' | 'know-your-partner' | 'game-card';

export const FORMATS: { id: FormatId; name: string; brief: string }[] = [
  { id: 'this-or-that', name: 'Send this to your partner: this or that',
    brief: 'Five quick either-or questions, one per screen, with "no both allowed". The first screen is the hook, such as "5 questions your partner has to answer (no both allowed)". Light, playful, the kind of thing people send without context.' },
  { id: 'more-likely', name: "Who's more likely, couples edition",
    brief: 'Eight short "who is more likely to..." prompts. The first screen says to point at each other on three. Warm and funny, never mean, never about money, health or exes.' },
  { id: 'closer-series', name: 'Questions that bring you closer (a numbered series)',
    brief: 'Five or six deeper questions that start real talk, titled as part N of a series so people follow for the next part. Gentle and sincere.' },
  { id: 'know-your-partner', name: 'How well do you know your partner?',
    brief: 'Six questions the viewer answers about their partner first, then checks with them. The first screen dares them to score 5 out of 6. Playful.' },
  { id: 'game-card', name: 'A real card from the game',
    brief: 'One real Nod Twice card from Levels 1 to 3, shown as the question to try tonight, then a screen that says what the game is: two phones, one link, nothing unlocks until you both say yes, Pass is always one tap.' },
];

/** Rotation: the game card twice a week, the rest in turn. The analyst can change the weights on Sundays. */
export const WEEK_PLAN: FormatId[] = ['this-or-that', 'game-card', 'more-likely', 'closer-series', 'know-your-partner', 'game-card', 'this-or-that'];

export const HASHTAGS = ['couplesgame', 'questionsforcouples', 'datenightideas', 'couplegoals', 'relationshiptips', 'longdistancerelationship', 'sendthistoyourpartner'];

/** Search phrases for the SEO writer's weekly post, in order. It skips any whose post already exists. */
export const SEO_QUEUE: { slug: string; phrase: string; angle: string }[] = [
  { slug: 'valentines-questions-for-couples', phrase: "valentine's questions for couples", angle: 'Thirty questions for Valentine\u2019s evening at home, from easy to deep, for couples together or on a call.' },
  { slug: 'this-or-that-questions-for-couples', phrase: 'this or that questions for couples', angle: 'Fifty quick either-or questions, grouped by mood, and how to turn them into a game.' },
  { slug: 'questions-to-ask-your-partner-on-a-date-night', phrase: 'questions to ask your partner on date night', angle: 'Questions for a date night in, in three rounds: warm-up, deeper, playful.' },
  { slug: 'deep-questions-for-couples', phrase: 'deep questions for couples', angle: 'Questions that start real conversations, with a note on when to ask them and how to listen.' },
  { slug: 'would-you-rather-questions-for-couples', phrase: 'would you rather questions for couples', angle: 'Would you rather questions for couples, clean and playful, grouped by theme.' },
  { slug: 'conversation-starters-for-couples', phrase: 'conversation starters for couples', angle: 'Conversation starters for couples who feel they have run out of things to say.' },
  { slug: 'valentines-day-ideas-for-long-distance-couples', phrase: "valentine's day ideas for long distance couples", angle: 'A Valentine\u2019s evening on a video call, with games that work over a screen.' },
  { slug: 'galentines-and-friends-question-game', phrase: 'question games for couples to play at home', angle: 'Question games couples can play at home with nothing but their phones.' },
];

/** Weekday numbers (0 = Sunday) for the weekly jobs. */
export const WEEKLY = { analyst: 0, seo: 1, creators: 3 } as const;
