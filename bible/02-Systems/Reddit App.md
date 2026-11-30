---
type: system
status: live
code:
  - server/reddit/devvit.json
  - server/reddit/vite.config.ts
  - server/reddit/src/app/main.ts#ROUTES
  - server/reddit/src/app/main.ts#setupBuild
  - server/reddit/src/app/devvitPort.ts#DevvitReddit
  - server/reddit/src/app/forms.ts#strikeForm
  - server/reddit/src/port.ts#Reddit
  - server/reddit/src/layout/build.ts#runLayout
  - server/reddit/src/actions.ts#strikeItem
  - server/reddit/src/actions.ts#markState
  - server/reddit/src/actions.ts#postNews
  - server/reddit/src/actions.ts#topModerator
  - server/reddit/src/law/words.ts#RULES
  - server/reddit/src/law/words.ts#POST_FLAIRS
  - server/reddit/src/law/words.ts#guidePage
  - server/reddit/src/law/words.ts#steps
  - server/reddit/src/law/automod.ts#automodConfig
  - server/reddit/src/law/strikes.ts#strike
  - server/reddit/src/law/strikes.ts#stepFor
  - server/reddit/src/law/posts.ts#patchNotes
  - server/reddit/src/law/posts.ts#removalComment
  - .github/workflows/reddit.yml
  - .github/workflows/ci.yml
  - .github/deploy-ready.sh
---
# Reddit App

The No Shores subreddit's own app: it sets the subreddit up, and gives its moderators a strike ladder, states for bug
reports and ideas, and patch notes and announcements in one shape
([[The Subreddit Is Claude's to Build, as Detailed as the Discord Bot]]; what it makes is in
[[The Subreddit as Claude Builds It]]). It is the [[Discord Bot]]'s counterpart on Reddit.

## How it works

A Devvit app, Reddit's own platform: a Node server Reddit hosts and runs for each request, with Reddit's API acting as
the app's account (a moderator of the subreddit) and Redis kept for each subreddit it is installed on. It runs nothing
of ours and calls nothing outside Reddit: Devvit turns down fetches to a game's own addresses, so it cannot read the
[[Accounts]] the way the Discord bot does.

| Part | What it does |
|---|---|
| The law (`law/`) | Plain TypeScript the tests run: the rules, removal reasons, flairs, sidebar widgets, guide post, wiki guide and checklist (`words.ts`), the AutoModerator config (`automod.ts`), the strike ladder (`strikes.ts`) and the posts and comments the app writes (`posts.ts`). |
| The port (`port.ts`) | What the app asks of Reddit and its store, in its own words. `app/devvitPort.ts` answers it with Devvit's client; the tests answer it with a subreddit held in memory. |
| The server (`app/main.ts`) | Each menu item, form and trigger in `devvit.json` is a POST to one route, answered with a form, a toast or a page to open. A route that throws answers with a toast saying to try again. |
| The build | `vite.config.ts` bundles the server into one CommonJS file, `dist/server/index.cjs`, the form Devvit loads. |

## The setup

**No Shores: set up the subreddit**, in the subreddit's moderator menu, is for the top moderator alone, with every
permission, as only a Discord server's owner builds its layout. It first shows its plan, what it would make, keep and
leave out, changing nothing; **Build** does it.

- **Parts are made once.** Each rule, removal reason, flair and widget is kept by its key and Reddit's id. One
  already there by the layout's name the first time the layout meets it is adopted and left as its maker set it; one a
  moderator deletes is left out of every later build. Rules have no id, so a rule renamed by hand counts as deleted.
- **The rules** are the code of conduct's eight, each with a removal reason of the same number.
- **Post flairs**: six members pick from, two for news and four states only moderators give. **User flairs**: Founder
  and Developer, moderators' to give; the top moderator gets Founder once, unless they wear a flair already.
- **The sidebar** gets a Play No Shores widget, its buttons to the game, the website and the Discord, and a list to
  browse posts by flair; the build that makes them puts them above the sidebar's other widgets.
- **The wiki**: the guide at `index`, the AutoModerator rules at `config/automoderator`, and the checklist at
  `noshores/setup`. A page is written when it is missing and rewritten only while the app made its last revision; a
  page a person edited last is left alone. With the wiki off, its pages wait.
- **The guide post** is posted as the moderators, flaired Announcement, locked and pinned first; a later build updates
  its words in place, and one deleted by hand stays deleted.
- **The checklist** is what only a moderator can do in Reddit itself: the wiki, post flair and members picking it, the
  description (its words given to paste), the icon and the banner. Each is ticked from what the app can read of the
  subreddit, and the build ends by opening it. Settings the app cannot read, such as requiring post flair and the
  safety filters, are always listed under their own heading.
- One build runs at a time: another is turned away, and the claim of one that died is taken over after ten minutes.

Installing the app sends the moderators a Modmail notification saying where the setup is.

## AutoModerator

Reddit runs the rules the setup writes on every post and comment, moderators left alone: link posts to sites other
than noshores.online, YouTube, Twitch and Reddit are removed; invites to any Discord server but the game's are removed;
titles in capitals are removed; accounts under a day old are reported, never removed; anything reported three times
waits for a moderator; and each Bug Report gets a pinned comment saying what helps fix it.

## The moderators' tools

- **Remove for a rule**, on a post or a comment, for a moderator with the Posts permission: the moderator picks the
  rule and may add a note. The item is removed, its author is told in a locked, distinguished reply (stickied on a post)
  naming the rule, the note and their strike count, and a mod note records the strike. Strikes are counted over 30 days,
  one an item; the third bans for a day and the fifth for a week, by a moderator with the Access permission, or the
  moderator is told the ban needs one. A moderator is never struck; an author who deleted their account is removed
  without a strike.
- **Mark its state**, on a post, for a moderator with Posts or Flair: Known Issue, Fixed, Planned or Declined, set as
  the post's flair with a pinned comment saying so and the moderator's note.
- **Post patch notes** and **Post an announcement**, in the subreddit's menu, for a moderator with Posts: a form, then
  a post as the moderators, flaired, pinned in its own slot (the guide first, announcements second, patch notes third)
  in place of the last of its kind, and opened.

## The deploy

A merge into `main` updates the app once the same commit has passed the check, only when what it is built from changed
since its last update ([[The Reddit App Updates on Each Merge]]): `ci.yml` calls `reddit.yml`, whose `ready` job asks
`deploy-ready.sh`, as the Discord bot's does. Devvit's command line then uploads a new version, its number the last
one's with the patch raised, and installs it on the subreddit; each update is recorded against the `reddit`
environment, which the next merge compares with. Run by hand from `main`, it updates whether anything changed or not,
but only a commit whose own CI check passed. It needs the secret `DEVVIT_AUTH_TOKEN`, the owner's Reddit sign-in as
`npx devvit login` keeps it in `~/.devvit/token`, and the variable `REDDIT_SUBREDDIT`; without them it warns and
changes nothing, and `main` stays green. The app itself, `noshores-bot`, was made by the owner at
developers.reddit.com.

## Limits

- Tested offline only: no version has run on Reddit yet ([[Open Questions]]). The form submissions carry the item a
  menu acted on in the form's data, as Devvit's documentation shows.
- Reddit installs an app it has not reviewed only on a subreddit of fewer than 200 members. Past that, each version
  needs Reddit's review (`devvit publish`), which also asks for a README in the app.
- Devvit answers a request within 30 seconds. A first build makes some 35 parts; one cut short is picked up by the next
  build, which makes only what is still missing.
- No house flairs: a member's house is what they pledged in the game, which the app cannot read.
- Reddit's own settings (the description, icon, banner, required flair, safety filters) are the moderators' to set;
  the checklist says which and where.
