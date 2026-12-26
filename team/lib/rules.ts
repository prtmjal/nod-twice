// The content rules every post must pass before Claude even scores it. These mirror the game's own
// rules in CLAUDE.md (rule 2) and tests/content.test.ts, so a post can never say what a card can't.

export const GENDERED = /\b(he|she|him|her|his|hers|boyfriend|girlfriend|husband|wife|man|woman|guy|girl|boy|bf|gf)\b/i;
export const NOT_ALLOWED = /\b(drunk|tipsy|wine|beer|alcohol|vodka|whisk(e)?y|cocktail|shots|weed|at the bar|teacher|student|schoolgirl|teen|teenage|daddy|mommy|step-?(mom|dad|sister|brother)|babysit|virgin)\b/i;
export const GRAPHIC = /\b(penis|vagina|breasts?|nipples?|orgasm|oral|genital|naked|nude|sex|sexy|sexier|sexiest|sexual|sexually|horny|kinky|kink|nsfw|18\+ content)\b/i;
/** Subjects a playful post never jokes about. */
export const OFF_LIMITS = /\b(ex|exes|cheat(ing|ed)?|divorce|debt|salary|weight|diet|therapy|depress(ed|ion)?|anxiety|suicide|abuse)\b/i;
/** Pressure the game's rule 4 bans, in posts too. */
export const PRESSURE = /\b(last chance|only \d+ left|hurry|expires? (soon|tonight)|don'?t miss out|limited time|act now)\b/i;

export interface Script {
  format: string;
  hook: string;
  slides: string[];
  endCard: string;
  caption: string;
  hashtags: string[];
  youtubeTitle: string;
  pinTitle: string;
  pinDescription: string;
  blogSlug: string;
}

export function checkScript(s: Script, recent: string[], blogSlugs: string[]): string[] {
  const problems: string[] = [];
  const all = [s.hook, ...s.slides, s.endCard, s.caption, s.youtubeTitle, s.pinTitle, s.pinDescription];
  for (const t of all) {
    if (GENDERED.test(t)) problems.push(`Gendered word in "${t}". Use "your partner" or "one of you".`);
    if (NOT_ALLOWED.test(t)) problems.push(`Word the game never uses in "${t}" (drink, youth or family framing).`);
    if (GRAPHIC.test(t)) problems.push(`Too explicit for a public post: "${t}". Suggestive at most.`);
    if (OFF_LIMITS.test(t)) problems.push(`Sensitive subject in "${t}". Keep posts light.`);
    if (PRESSURE.test(t)) problems.push(`Pressure wording in "${t}". No urgency or guilt.`);
  }
  if (!s.hook || s.hook.length > 70) problems.push('The first screen needs a hook of 70 characters or fewer.');
  if (s.slides.length < 4 || s.slides.length > 10) problems.push(`Needs 4 to 10 question screens, has ${s.slides.length}.`);
  for (const t of s.slides) if (t.length > 110) problems.push(`Screen too long to read in 3 seconds: "${t}".`);
  if (!/\bsend\b/i.test(s.caption)) problems.push('The caption should ask people to send it to their partner.');
  if (s.caption.length > 2000) problems.push('Caption is over 2,000 characters.');
  if (s.youtubeTitle.length > 95) problems.push('YouTube title is over 95 characters.');
  if (s.pinTitle.length > 100) problems.push('Pin title is over 100 characters.');
  if (s.hashtags.length > 8) problems.push('Use 8 hashtags or fewer.');
  if (s.blogSlug && !blogSlugs.includes(s.blogSlug)) problems.push(`The pin links to a blog post that doesn't exist: ${s.blogSlug}.`);
  const seen = new Set(recent.map(norm));
  if (seen.has(norm(s.hook))) problems.push('This hook was used in the last 60 days.');
  const repeats = s.slides.filter(t => seen.has(norm(t)));
  if (repeats.length > 1) problems.push(`${repeats.length} screens repeat lines from the last 60 days.`);
  return problems;
}

export const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
