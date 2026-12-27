# The Nod Twice team

Eight agents that grow Nod Twice while the founder only reviews. They run as GitHub Actions in this
repository, every morning at 9 AM IST, and end with one report issue assigned to the founder.
Nothing here is deployed with the game: `team/` is left out of the Docker image.

| Agent | File | When | What it does | Runs alone or waits |
| --- | --- | --- | --- | --- |
| Engineer | `agents/engineer.ts` | Daily | Checks the home page, blog, sitemap, 404s, the game, its health, the Pass switch and the Gumroad page. A failure opens one issue with a suggested fix | Fixes wait for a merge |
| Script writer | `agents/writer.ts` | Daily | Writes two Reel scripts in the day's format from real Level 1-3 cards | Alone |
| Critic | `agents/critic.ts` | Daily | Runs the content rules (`lib/rules.ts`, the same as the game's), then scores each script out of 10; under 7 gets one rewrite, then is dropped. Looks at three frames of the finished video | Alone |
| Video editor | `agents/editor.ts`, `video/` | Daily | Renders a 9:16 Reel with original music made in code (`video/music.ts`), and a Pinterest pin | Alone |
| Publisher | `agents/publisher.ts` | Daily | Uploads to Buffer and schedules posts two days ahead at 02:00 UTC (9 PM New York and 6 PM Los Angeles the evening before, 7:30 AM IST). With `AUTO_POST` set to `off` it saves drafts only | On since the founder's yes on Dec 27, 2026 |
| Scout | `agents/scout.ts` | Creators on Wednesdays | Finds small couple creators and drafts a note. Its Reddit search is off (`REDDIT_SCOUT` in `config.ts`): Reddit blocks GitHub's servers and stopped giving out new API keys on Oct 31, 2026 | The founder sends them himself |
| SEO writer | `agents/seo.ts` | Mondays | Writes a blog post for the next phrase in `SEO_QUEUE`, runs the site's blog tests, opens a PR | The merge is the founder's |
| Analyst | `agents/analyst.ts` | Sundays | Game totals from `/api/stats`, Pass sales from Gumroad, posts made; adjusts format weights | Alone |
| Lead | `agents/lead.ts` | Daily | Writes the report issue: what goes out and when, how to stop it, site status, drafts to send | Alone |

## Stopping a post

Each post has a code, such as `R1230` (the day it goes live). Comment `stop R1230` on that day's report.
Only the repository owner's comment counts. The stop workflow removes it from Buffer and replies.

## Setting it up

Secrets (Settings, Secrets and variables, Actions):

- `ANTHROPIC_API_KEY`: from the Claude Console. Without it the team only runs the site check.
- `BUFFER_API_KEY`: from a Buffer account just for Nod Twice, with Instagram, YouTube and Pinterest connected.
- `STATS_TOKEN`: the same value as on Railway, for the Sunday numbers.
- `GUMROAD_ACCESS_TOKEN` (optional): for Pass sales in the Sunday numbers.
- `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET` (optional): from a free "script" app at reddit.com/prefs/apps. Only used if `REDDIT_SCOUT` is turned back on; Reddit stopped giving out new keys on Oct 31, 2026.

Variables:

- `AUTO_POST` (optional): posting is on by default; set it to `off` to save Buffer drafts only.
- `PINTEREST_BOARD_ID` (optional): the board pins go to. Without it the publisher picks the board itself from Buffer: one named Nod Twice, else one about couples, else the first.
- `TEAM_MODEL` (optional): defaults to `claude-opus-5-6`.

## Rules the team keeps

- Public posts use only Level 1-3 talk cards and the game's content rules: gender-neutral, suggestive at most, no alcohol, youth or family framing, no pressure wording.
- Nothing about players: the analyst reads daily totals only, and the site check's own visits are left out of them.
- No agent posts on Reddit, messages a creator, merges code or spends money.
- A run makes at most 30 Claude calls (`TEAM_MAX_CALLS`). A normal day uses about 6 to 8.

## Running it locally

```
cd team && npm ci
npm test                    # the team's own checks
npx tsx run.ts daily --dry  # makes everything and prints the report; sends nothing
```

`ant auth login` (or set `ANTHROPIC_API_KEY`) to let the dry run write scripts.
