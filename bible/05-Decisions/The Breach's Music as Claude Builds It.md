---
type: claude-calls
date: 2026-11-28
status: in force
---
# The Breach's Music as Claude Builds It

Asked "We need to overhaul the raid music with our own sound system instead of using freesound tones", the owner set
[[The Breach's Music Is Played on the Game's Own Sound]]. Replaces in part [[The Drowned Vale as Claude Builds It]]:
its music's rows "The drums' recordings" and "Until a pick comes". Claude's calls in building it, in [[Music]] ("The
synthesiser's own instruments", "The Drowned Vale"):

| Call | Chosen | Why |
|---|---|---|
| The engine | One engine (`synth.ts`) every instrument shares: a harmonic tone as one wave a note, partials of its own with their own rings and twins, bands of noise, a body of resonances for a channel, a vibrato, a tremolo, a pitch's glide and a lowpass over the note; each instrument only data (`voices.ts`) | One tested engine, not a voice of special cases; what two-operator FM cannot make |
| The band | Every harmonic and partial over 6 kHz never built; a sine over 1.5 kHz dead within a tenth of a second; each channel's instruments through two lowpasses at 5.6 kHz | The music's laws, held by the engine for every instrument rather than by each design |
| The cost | Noise filtered once for the page (a second of it, a quarter tone a band) and looped, never a filter a note; one lowpass a note, its unison kept in one place where it has a lowpass, spread only for the organ, the choirs and the drone (the drone's three voices each with a lowpass of its own); every wave and band of noise made ahead once the Vale's scores are built, at most 2 ms a frame | A dense bar renders near an FM family's fight; no fight's first notes build anything on its frame |
| The levels | Each instrument's gain sets one note as loud as the FM voice its track was balanced for; the fights at the families' loudness, the bosses' first phases half a decibel under a fight and each phase louder than the last, the calm pieces as Saltmere's theme | The scores' mix kept as written; the music's measured targets |
| The low choir | Three voices of a breathy throat, a vibrato coming in late, through the formants of a dark "oh" swaying to "ah" and back over seven seconds, a breath under it | A drowned chapel's chant: voices and vowels, not a pad |
| The high choir | Higher voices on "ah" closing to "oo" over nine seconds, slower to speak | The peak's voices over the low choir, in another vowel |
| The organ | Its ranks as harmonics (principal, octave, twelfth, fifteenth, a soft mixture), two ranks three cents apart beating as a celeste, each pipe's chiff and the wind under it | A chapel organ's sound is its ranks and its speech |
| The double bass | A bowed string's saw-like tone through a big body's low resonances, the bow's bite and its hair, a slow small vibrato, two desks a few cents apart | The floor of the band, bowed |
| The low cellos | Short strokes, the bow biting and lifting, its brightness gone with it | The ostinato's drive |
| The cello | A long bowed line scooping a little into each note, its vibrato late, through the wooden body | The theme's strain and its defeat, sung |
| The horn | A brass tone opening as the lips speak, brighter the harder it is blown, a lip's scoop, through a bell turned away | The Steward's doubling: dark, then blazing at its height |
| The drone | A hollow tone in three wide voices, its lowpass opening over six seconds, swelling and ebbing, over the deep water's rumble | The modern layer under every fight, breathing |
| The bells | A minor-third chapel bell's partials (the hum, the prime, the tierce, the quint, the nominal and above), each ringing on its own time, the low ones warbling, struck by a dull clapper | A bell's inharmonic partials and long ring; the minor third makes it mourn |
| The Lattice's glass | A glass harmonica's near-pure tone, slow to speak, two sines a breath apart beating, two faint partials | The Lattice glows as glass |
| The waterphone | A bowed rod's inharmonic partials, a neighbour rod a tritone off, the pitch bending slowly as the water tips, the bow's rasp | The Ways' eerie bowed rods |
| The timpani | A kettle's tuned modes (1, 1.5, 1.74, 2, 2.25, 2.5) dying each on its own time, the pitch settling, the mallet's thump | A tuned drum's body |
| The taiko | A great skin's modes falling in pitch, the wooden body's thud and the stick's click; its heartbeat the same drum struck low | A skin and a body; the heart is the taiko's own |
| The frame drums | A thin skin's quick modes and a slap of the skin's noise, a rim's tick | The hand drum's dry slap |
| The boom | A sub falling from 1.6 to 0.6 of its pitch over a low rumble and an impact's thud | The modern downbeat |
| Struck metal | A girder's clang of inharmonic partials and bright noise, all gone in a tenth of a second | No struck high tone rings |
| The bowed cymbal | Noise rung through five narrow modes of a plate, swelling to its beat and cut a tenth of a second after | A cymbal's bowed shimmer, as a swell, never ringing |
| The riser | A band of noise swelling as its lowpass opens from dark to bright into the bar line | Never a pitched sweep |
| The felt piano | A hammer in felt: a soft tone of few harmonics dulling as it dies, two strings a note, the felt's thump | The Descent's and the Stair's sparse piano |
| The harp | A string plucked a seventh of its length from its end, its brightness dying before its body | The Stair's harp |
| The singing bowl | Its few inharmonic partials rubbed and held, the lowest two beating slowly | The Descent's bowl, rubbed under the piano |
| The calm pieces' deep stroke | The taiko, far and soft | One drum of the Vale's own |
| The scores | Notes, keys, tempi, takes and arrangers kept; only levels changed: the fights' 1.4 to 2.55 (the Two Shores' 0.93 of it), the bosses' phases at 1.56 (the Scrivener's 1.01 of it, the Steward's 0.97) rising by 1.25, 1.55 and 1.8, the calm pieces at 3.2 | The instruments sit otherwise than the FM bank did; the music's measured targets |
| The stings | Each at its own song's level: a boss's wake and end at its first phase's, its fall at its third's, the Ways' and the Two Shores' at theirs | A wake runs straight into its phase, so no seam drops in level |
| The Unlit Ways' loudness | About a decibel under the other fights, as its score's 0.9 sets it, and its tension some 3 dB under its fight, not 4 to 6 | Stealth, no drums: its fight brings in only a low pulse |
| What goes | The 21 `music.*` cues and their picks, the sampled voices, root.py and their tests | The Vale's tracks name none |
