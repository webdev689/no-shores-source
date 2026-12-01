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
  - server/reddit/src/app/send.ts#sendJson
  - server/reddit/src/port.ts#Reddit
  - server/reddit/src/layout/build.ts#runLayout
  - server/reddit/src/setup.ts#setupStep
  - server/reddit/src/law/guide.ts#setupReport
  - server/reddit/src/actions.ts#strikeItem
  - server/reddit/src/actions.ts#markState
  - server/reddit/src/actions.ts#postNews
  - server/reddit/src/actions.ts#topModerator
  - server/reddit/src/law/words.ts#RULES
  - server/reddit/src/law/words.ts#POST_FLAIRS
  - server/reddit/src/law/guide.ts#guidePost
  - server/reddit/src/law/guide.ts#guidePage
  - server/reddit/src/law/guide.ts#steps
  - server/reddit/src/law/boards.ts#BOARDS
  - server/reddit/src/law/boards.ts#boardWidget
  - server/reddit/src/law/posts.ts#cardText
  - server/reddit/src/law/posts.ts#crewCall
  - server/reddit/src/boards.ts#changeBoard
  - server/reddit/src/actions.ts#developerReplied
  - server/reddit/src/actions.ts#postCrewCall
  - server/reddit/src/app/richText.ts#richTextOf
  - site/src/art/heroScene.ts#redditBanner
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

The No Shores subreddit's own app: it sets the subreddit up, keeps boards of known issues, planned ideas, patch notes
and the developers' replies, links each developer's reply from the top of its thread, and gives moderators a strike
ladder, states for bug reports and ideas, and patch notes and announcements in one shape
([[The Subreddit Is Claude's to Build, as Detailed as the Discord Bot]],
[[The Subreddit Gets a Deep Audit and a Design Pass to Draw Players In]]; what it makes is in
[[The Subreddit as Claude Builds It]]). It is the [[Discord Bot]]'s counterpart on Reddit.

## How it works

A Devvit app, Reddit's own platform: a Node server Reddit hosts and runs for each request, with Reddit's API acting as
the app's account (a moderator of the subreddit) and Redis kept for each subreddit it is installed on. It runs nothing
of ours and fetches nothing: Devvit turns down fetches to a game's own addresses, so it cannot read the [[Accounts]]
the way the Discord bot does. Reddit itself fetches the welcome post's picture when the app asks it to host one.

| Part | What it does |
|---|---|
| The law (`law/`) | Plain TypeScript the tests run: the rules, removal reasons, flairs and Play widget (`words.ts`); the welcome post, the wiki guide and the checklist (`guide.ts`); the boards (`boards.ts`); the AutoModerator config (`automod.ts`); the strike ladder (`strikes.ts`); and the posts, cards and comments the app writes (`posts.ts`). |
| The port (`port.ts`) | What the app asks of Reddit and its store, in its own words. `app/devvitPort.ts` answers it with Devvit's client; the tests answer it with a subreddit held in memory. |
| The boards (`boards.ts`) | A board's entries in the store, rewritten to its wiki page and its sidebar widget on each change. A write that fails is logged and left for the next change; it never undoes the act it follows. |
| The server (`app/main.ts`) | Each menu item, form, trigger and scheduled task in `devvit.json` is a POST to one route, answered with a form, a toast or a page to open, as JSON that states its length (`app/send.ts`): Reddit's runtime refuses a reply without one. A route that throws answers with a toast saying to try again. |
| Rich text (`app/richText.ts`) | The welcome post's blocks as Reddit's rich text, the one way a post opens on a picture; Reddit's Markdown takes none. |
| The build | `vite.config.ts` bundles the server into one CommonJS file, `dist/server/index.cjs`, the form Devvit loads. |

## The setup

**No Shores: set up the subreddit**, in the subreddit's moderator menu, is for the top moderator alone, with every
permission, as only a Discord server's owner builds its layout. It first shows its plan, what it would make, keep and
leave out, changing nothing; **Build** makes its first part at once and the rest in the background, and a Modmail
message brings the result. Opening the menu again shows what is made so far and what is still to make.

- **In steps.** Reddit answers a request within 30 seconds, and a first setup takes longer. Build claims the setup,
  so a second press is turned away, makes its first part at once while the moderator waits (`setup.ts`,
  `startSetup`), and asks Reddit's scheduler for the next step. Each step writes for 12 seconds, stops before its next
  write, and asks for the one after; Reddit runs a scheduled step about once a minute. The chain renews its claim each
  step, and a chain silent for two minutes has given it up. If the next step cannot be scheduled, the claim is given
  up and Build says to run it again: each press makes the next part, so pressing Build finishes the setup whatever
  the scheduler does. The last step sends the moderators a Modmail message: every part the subreddit holds, counted
  whole, the welcome post and the Founder flair, each step only a moderator can take, and the checklist's address,
  or, with the wiki refused, that the wiki is to be turned on and the setup run again. A step that fails, or a chain
  still unfinished after 20 steps, gives up the claim and says so in Modmail; a step Reddit cuts off says nothing,
  and its claim lapses in two minutes.
- **A refusal stops only its part.** Each part, and each section's reading, is tried on its own: one Reddit refuses
  is kept with Reddit's own words and the setup goes on to the rest. A part refused once is not asked for again in the
  same chain, so a refusal costs no step its time. The result names each refusal in Reddit's words at its top, its
  subject counts them, and Build's line says so when the setup finishes while the moderator waits; the plan lists
  them too. Running the setup again tries them again. A refused wiki `index` stops the other pages being tried.
- **Parts are made once.** Each rule, removal reason, flair and widget is kept by its key and Reddit's id. One
  already there by the layout's name the first time the layout meets it is adopted and left as its maker set it; one a
  moderator deletes is left out of every later build. Rules have no id, so a rule renamed by hand counts as deleted.
- **The rules** are the code of conduct's eight, each with a removal reason of the same number.
- **Post flairs**: six members pick from, two for news and five states only moderators give. **User flairs**: Founder
  and Developer, moderators' to give; the top moderator gets Founder once, unless they wear a flair already.
- **The sidebar** gets Play No Shores (its buttons to the game, the website and the Discord), From the developers,
  Known issues, and a list to browse posts by flair; the build that makes them puts them above the other widgets.
- **The wiki**: the guide at `index`, the AutoModerator rules at `config/automoderator`, the four boards' pages, and
  the checklist at `noshores/setup`. A page is written when it is missing or Reddit holds it empty, and rewritten only
  while the app made its last revision; a page a person edited last is left alone. A page is compared after undoing
  the escapes and line ends Reddit may hand back, so an unchanged page is never rewritten. The pages are written even
  while Reddit reports the wiki off, since moderators may write it then; members read them once it is on, which the
  checklist says. Reddit reads AutoModerator's rules as the page is written and refuses the whole page for one rule it
  will not take; then each rule is written in turn with those Reddit took, once a run and within one step, so the
  others still run and each refused rule is named in the result.
- **The welcome post** is posted as the moderators, flaired Announcement, locked and pinned first, opening on the
  website's share picture, which Reddit is asked to host once and whose Reddit copy is kept; if Reddit cannot fetch
  it, or refuses the post with it, the post goes up on its words alone. It is made before the wiki, so it never
  waits on it. Once Reddit takes a post, a refused flair, pin or lock is logged, never thrown, so the app keeps the
  post's id and never posts it twice. A later build updates its words in place when they differ from those the app
  last wrote, and one deleted by hand stays deleted.
- **The checklist** is what only a moderator can do in Reddit itself: the wiki, post flair and members picking it,
  pictures and videos, spoiler tags, the description (its words given to paste), the icon and the banner. Each is ticked
  from what the app can read of the subreddit, and the result's Modmail message names it. Settings the app cannot read,
  such as requiring post flair, the safety filters and the community's topic, are always listed, and so is the Crew
  Call's switch.
- One build runs at a time: another is turned away, and the claim of one that died is taken over after ten minutes.
- The checklist ticks what it can see is set, not what it is: a placeholder description, icon or banner counts.

Installing the app sends the moderators a Modmail notification saying where the setup is. The website draws the
banner, `reddit-banner.png`: the home page's harbour at night, its lower band at 1920 by 576, the ships at its middle.

## The boards and the developers

- **Known issues** gains a post marked Known Issue and loses it at any other state; **Planned ideas** the same for
  Planned. **Patch notes** gains each patch notes post. **From the developers** gains each comment whose author wears
  the Founder or Developer flair the setup made, kept to its latest 25. Each board is a wiki page, newest first; From
  the developers and Known issues also show their latest five in the sidebar, with a link to the page.
- **The thread card**: one comment the app pins at a thread's top, edited in place, holding the state moderators
  marked with their note, and a link to each developer's reply there, each once. A card deleted by hand is posted
  again at the next change.

## AutoModerator

Reddit runs the rules the setup writes on every post and comment, moderators left alone: link posts to sites other
than noshores.online, YouTube, Twitch and Reddit are removed; invites to any Discord server but the game's are removed;
titles in capitals are removed; accounts under a day old are reported, never removed; anything reported three times
waits for a moderator. A Bug Report gets a pinned comment saying what helps fix it, a Suggestion how ideas are weighed,
and a Looking for Crew post what to add.

## The moderators' tools

- **Remove for a rule**, on a post or a comment, for a moderator with the Posts permission: the moderator picks the
  rule and may add a note. The item is removed, its author is told in a locked, distinguished reply (stickied on a post)
  naming the rule, the note and their strike count, and a mod note records the strike. Strikes are counted over 30 days,
  one an item; the third bans for a day and the fifth for a week, by a moderator with the Access permission, or the
  moderator is told the ban needs one. A moderator is never struck; an author who deleted their account is removed
  without a strike.
- **Mark its state**, on a post, for a moderator with Posts or Flair: Known Issue or Fixed for a bug, Planned, Added or
  Declined for an idea, set as the post's flair and on its card with the moderator's note, and kept on the boards.
- **Post patch notes** and **Post an announcement**, in the subreddit's menu, for a moderator with Posts: a form, then
  a post as the moderators, flaired, pinned in its own slot (the welcome post first, announcements second, patch notes
  third) in place of the last of its kind, and opened. Patch notes join their board.
- **The Crew Call**, off at first: with its switch on in the app's settings, each Monday at 17:00 UTC the app posts a
  thread for finding people to sail with, flaired Looking for Crew and pinned fourth in place of last week's.

## The deploy

A merge into `main` updates the app once the same commit has passed the check, only when what it is built from changed
since its last update ([[The Reddit App Updates on Each Merge]]): `ci.yml` calls `reddit.yml`, whose `ready` job asks
`deploy-ready.sh`, as the Discord bot's does. Devvit's command line then uploads a new version, its number the last
one's with the patch raised, and installs it on the subreddit, waiting 20 seconds and trying again, up to eight times,
while Reddit says the new version is still being processed; each update is recorded against the `reddit` environment,
which the next merge compares with. Run by hand from `main`, it updates whether anything changed or not, but only a
commit whose own CI check passed. It needs the secret `DEVVIT_AUTH_TOKEN`, the owner's Reddit sign-in as `npx devvit
login` keeps it in `~/.devvit/token`, and the variable `REDDIT_SUBREDDIT`; without them it warns and changes nothing,
and `main` stays green. The app itself, `noshores-bot`, was made by the owner at developers.reddit.com.

## Limits

- Tested offline only: no version has run on Reddit yet ([[Open Questions]]). The form submissions carry the item a
  menu acted on in the form's data, as Devvit's documentation shows; whether Reddit fetches the welcome post's picture
  from the website is unchecked.
- Reddit installs an app it has not reviewed only on a subreddit of fewer than 200 members. Past that, each version
  needs Reddit's review (`devvit publish`), which also asks for a README in the app.
- A developer is known by the flair template they wear: a Founder or Developer flair made by hand, not by the setup,
  is not counted. A reply that is edited or deleted stays on its card and its board.
- No house flairs: a member's house is what they pledged in the game, which the app cannot read.
- Reddit's own settings (the description, icon, banner, required flair, safety filters, topic) are the moderators' to
  set; the checklist says which and where.
