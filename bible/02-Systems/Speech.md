---
type: system
status: live
code:
  - client/src/speech/voice.ts#speakSyllable
  - client/src/speech/cast.ts#castOf
  - client/src/speech/cast.ts#scenesOf
  - client/src/speech/typing.ts#Typing
  - client/src/speech/conversation.ts#Conversation
  - client/src/speech/dialogue.ts#DialogueBox
  - client/src/speech/overheads.ts#Overheads
  - client/src/speech/place.ts#overheadPlace
  - client/src/speech/dialogue.ts#dialogueNode
  - client/src/speech/talk.ts#playTalk
  - client/src/speech/talk.ts#talksOf
  - client/src/speech/replies.ts#repliesNode
  - client/src/speech/dialogue.ts#continueDialogue
  - client/src/speech/pace.ts#movesOnByItself
  - client/src/game/npc/npcSpeech.ts#sayInScreen
  - content/story/cast.json
---
# Speech

How characters speak, after fight-life's voice blurb system, as the owner asked
([[The Game Opens With a Story Mission at Sea]]): a voice made in the browser for every line, a dialogue box that
types each line as it is heard, and short barks over a speaker's head, their words alone
([[Speech Blurbs Show Their Text Without Glyphs]]). Every line keeps to [[Dialogue]].

## How it works

- **The cast.** `content/story/cast.json` names each speaker (the name shown, their voice, and the colour their name
  is shown in) and each voice's numbers: its lowest pitch, how far above that a syllable may land, the muffle, the
  volume and a syllable's length. A mission's scenes are lists of lines, each a speaker, the words, and, if wanted,
  `kind: "bark"` and an emote, which a scene keeps as written but nothing shows.
  `castOf` and `scenesOf` refuse a speaker without a voice, a voice whose syllable is under 0.04 s, a line by someone
  not in the cast, a line without words, an emote or kind they do not know, and a speaker, a voice or a scene named
  `__proto__` (the one key a plain object cannot keep as its own). The dialogue check in
  `cargo xtask check` refuses all of the same, besides holding every scene to [[Dialogue]]'s numbers and marks, so a
  story the speech system cannot read never passes the check.
- **One voice for everyone.** Each syllable is a buzz through two band-passes set to a vowel rolled for that syllable,
  a low-pass that muffles it, a short swell and fall, and a pan: talk heard through wind and timber rather than words
  made out. Speakers differ only by their numbers. A bark leans on each syllable, a little higher and louder.
- **Every line on screen is heard.** The typewriter drives the voice: 28 characters a second, held 0.3 s on a full
  stop, a question or a cry inside a line. A syllable sounds every syllable's length while a letter or a digit is being
  typed, never on a space or a mark, and neither a gap nor a slow frame stores up syllables to fire at once after it.
  With sound asleep or silenced, the words still show. A head with no point on the screen is silent, as its words are
  hidden.
- **The dialogue box** stands bottom centre, clear of the vitals and over the ship's console, in the Enhanced Plus
  window with the speaker's name in its header band, both at 22 px. Each speaker's name is in their own colour
  ([[The Tack Gives the First Horse, the Prologue Ends in Plain Clothes, and Each Speaker Is Named in a Colour]]), one
  with none in the kit's brass: each reads at 4.5 to 1 or better on the box even over a white sky, no two speakers share
  one, and two who speak in one scene are far apart (0.1 in OKLab, about five times the least the eye tells apart;
  `cast.test.ts`). The house leaders are named in their house's hue, the stranger alone in sea-glass teal, the Grey
  Tithe in greys. A keeper's own screen names its keeper in that screen's colour.
- **Moving on** ([[Dialogue Waits for a Click by Default, With Auto as a Setting]]). By default a line waits once typed:
  a press of Continue (the left click, Space or E, the pad's A, rebindable as every control is) while it types shows it
  whole, and once it is typed moves to the next. While a line takes the press, the press is the line's alone: it neither
  swings, nor jumps, nor uses, nor takes the stranger's hand, nor sails the ship there; off the story its keys held do
  nothing else either (a drawn bow does not fire), while in the story Space held still skips. A bark said in the box
  moves on by itself, as barks over heads do. Once typed, the waiting line shows a small prompt at the right of
  the name's band: the cap of the key or button bound to Continue, for the keys or the pad as the player played last
  (the mouse drawn with its left button lit, a key's name, the pad's button drawn), then "Continue". Under Auto,
  chosen in Settings' Controls (kept with the account beside the controls, [[Accounts]], "Binds"), a line moves on by
  itself 1.6 s after it is typed, with no prompt. A line said while a fight is on moves on by itself under either: in
  the story the sea fight's cries, the wreck's fight (the wisp's coming among it) and the ram; on land or at sea a house
  road's scene begun while the music hears the player in a fight (a foe engaged, a blow struck, a fight at sea;
  [[Music]]), or still being said when one begins, from then on. A speaker
  whose name is empty is a voice from nowhere: no box, the words alone in the middle of the screen, faint; it waits
  as any line does, its prompt under its words, as faint. The game draws the box itself, as a layer put under every
  other of its interface, so the HUD's own layers (the menu, a window, the veil) stand over it, and the barks over heads
  stand under every layer, the box among them. Words still to be typed are laid unseen, so the typed never reflow. A
  screen reader hears each line once, whole, with its speaker's name, once it is typed; while a named speaker's words
  are up the HUD gives way to the box.
- **Talks and replies**, as the owner set them
  ([[The Story Opens at the Pledge in Three Acts, Kerra Penrose Sends It, and Act One Follows Thule to Cragmoor]],
  "Replies, new with it"). A story file may hold `talks`: each a scene that asks, 2 to 4 replies and, if wanted, a reel
  played first (`talksOf`, `playTalk`). Once the asking scene's last line is typed, the replies are listed under it in
  the box, as The Witcher 3's and Skyrim's are: a row each over a rule, its number dim at its left, the one chosen lit
  in brass with a brass bar at its edge, one already asked faded (`repliesNode`). The arrows or W and S move the
  choice, kept within the list, 1 to 4 pick one, and Continue picks the one chosen; the pad's D-pad walks them and its
  A picks; a free pointer chooses what it moves over and picks what it clicks, and its click off them picks none
  (a locked pointer's click is Continue's). The box
  then takes the pointer, and a press of a key or button the replies use acts on nothing else (a 3 picks the third and
  does not heal), though W or S held still walks; under a window the keys are the window's. The replies wait for a pick
  under either pace, in a fight too. A reply is the player's choice, not a line, so it is never voiced; a screen
  reader hears the line with the replies after it, each by its number, and each reply the keys move to. Its answer is a
  scene of its own, and once it is said the replies are listed again under its last line, the choice on the first not
  yet asked, until the player picks carry on, the last reply and the only one that ends the talk, whose scene is said
  last. What the player picks changes only what is said. A talk's reel is played through the hook the talk is given,
  which it waits on; until the story's pictures are drawn, the hook ends at once. A story file may hold `reels` too,
  each told by one speaker over its plates (a picture, its seed, its seconds, the frame it pans from and to, and the
  lines heard over it), whose lines the dialogue check holds to a line's words and marks but not to a scene's 8 or a
  turn's 2 ([[Dialogue]]).
- **Barks** stand over the speaker's head, typed and voiced as the box's lines are, held a second once typed, then
  faded. A new bark over a head replaces the last.

- **Overlook's people.** The keepers speak on their screens, as Destiny's vendors do: a greeting as it opens, thanks
  after a ware bought and a line for a player short of the price, each a one-line scene of `content/story/keepers.json`
  said in turn, and a quest's scene they say alone while their screen is open, a line at a time, each held 1.6 s once
  typed (`sayInScreen`); while a line types and 1.6 s once typed the keeper is speaking (`keeperSpeaking`), and the
  notices of what is obtained wait as they do for the dialogue box; the line stands over their name, their name in their
  screen's colour ([[Interface]], "The social space's counters";
  [[Keepers, Quests and Items Obtained Follow Destiny 2's Vendor Screen]]). A scene with another speaker, and the
  stranger's, waits for the screen to close and is said in the dialogue box, which keeps the face-to-face shot. The
  stranger's welcome to Overlook is `content/story/welcome.json` ([[Prologue]], "The stranger's welcome"). Each speaker
  talks in a voice of their own ([[Every Line Reads as Spoken, and the Lore Is Detailed, Mysterious and Gripping]]).

## Limits

- A pace kept in a browser alone reaches the account only when the player next changes the pace or a control.
- A keeper's screen says its lines on its own timing, 1.6 s each once typed, under either pace.
- A line too long for the box's two rows grows the box upward rather than paging. [[Dialogue]] keeps lines to 14
  words, which fit.
- Lines are not yet shown in a speaker's portrait, and the mouth of a figure does not move with the voice.
- The voice is made to the owner's ask for fight-life's voice blurb, but that repository's source has not been
  compared against it: how closely it matches is unchecked.
