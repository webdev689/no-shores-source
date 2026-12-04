---
type: system
status: live
code:
  - crates/combat/src/fighter.rs#Side
  - crates/combat/src/shots.rs#foe_speed
  - crates/combat/src/step.rs#step_fighter
  - crates/combat/src/judge.rs#judge
  - crates/combat/src/judge.rs#suffer
  - crates/combat/src/lock.rs#hold
  - crates/combat/src/strike.rs#struck
  - crates/combat/src/trim.rs#Trim
  - crates/combat/src/shapes.rs#Telegraph
  - crates/combat/src/shots.rs#fly
  - crates/combat/src/arms.rs#arms_of
  - crates/combat/src/tiers.rs#melee_tiers
  - crates/combat/src/tiers.rs#ranged_tiers
  - crates/combat/src/tiers.rs#drop_off
  - crates/combat/src/fighter.rs#holding
  - crates/combat/src/shots.rs#BRACE_GAP
  - crates/combat/src/fighter.rs#loaded
  - crates/combat/src/tuning.rs#PARRY_WINDOW
  - crates/combat/src/tuning.rs#PLAYER_GRACE
  - crates/combat/src/judge.rs#fell
  - crates/combat/src/fighter.rs#dodge_mend
  - crates/combat/src/status.rs#Statuses
  - crates/room/src/statuses.rs#give
  - crates/room/src/perks.rs#verbs_after
  - crates/combat/src/drink.rs#can_drink
  - crates/combat/src/drink.rs#drink
  - crates/combat/src/drink.rs#recharged
  - crates/combat/src/tuning.rs#DRINK_HEALS
  - crates/room/src/recharge.rs#kill_share
  - crates/room/src/recharge.rs#DEALT_SHARE
  - client/src/combat/healLight.ts#HealLights
  - client/src/combat/healLight.ts#healEdgeNode
---
# Combat

How fighters fight, as Soulframe has it, with DFO's swings and its foes' telegraphed blows
([[Combat Is Soulframe's, With DFO's Enhanced AI]]): a guard held and a parry pressed just as a blow lands, a dodge's
hop that blows pass through, Grace after Sekiro's Posture ([[Stamina and Poise Become Grace, After Sekiro's Posture]]),
and a soft lock that steers a fighter's blows at the foe it fights.
Players and foes fight by the same rules, which the [[Server]] decides and each browser predicts for its own player.

## How it works

- **One crate for every machine.** The `combat` crate holds the rules, beside [[Movement]]'s, and steps a fighter in the
  same whole ticks of 1/60 s. A fighter is a body and everything a fight keeps for it: what it holds, health, Grace,
  what it is doing, its aim and its soft lock's target, and its side: the players', or an enemy faction's by its
  number ([[Enemies]]); fighters of different sides are each other's foes. An ally the rules drive on the players' side
  fights by a foe's rules, not a player's: a player's loadout's tiers, wider parry window, flinch and aimed shot are
  a player's own. What a fighter does to others is the host's to ask: its tick says when a blow lands, and the host
  finds who it reaches and judges it against them.
- **What it holds.** The forge layers in its hands decide its arms: a dagger, sword, mace, flail, axe, warhammer,
  staff or greatsword (a sword with both hands on its hilt), fists with nothing drawn, or a bow, crossbow, pistolet,
  double pistolet (a pistolet in each hand) or thunderlock. The left hand holds a shield, a second blade or mace (the
  pair's blows take turns between the hands), a torch, or nothing; a two-handed weapon leaves it empty. In a room a
  player holds only what a loadout they wear puts in their hands ([[Gear]], "Loadouts"). A player's swing needs a
  melee weapon in hand ([[A Player Cannot Attack Without a Weapon]]): with bare hands or a ranged weapon drawn the
  swing's button makes no attack and takes up no weapon, and the room takes no swing from a player's input without one
  but the Lodestone's bearer's, whose swing is the relic's Strike ([[Breaches]]); a melee weapon put away is drawn and
  swung by the one click ("Presses kept"). Foes and companions keep their fists. Metals do not change a
  fight. A blow carries
  its weapon's element, which only a foe's shield weighs, in the room ([[Gear]], "Elements and shields";
  [[Weapons Carry Blaze, Volt or Cosmic, and Foes Carry Shields]]).

| Weapon | Reach (m) | Damage | Weight | Blow lands / swing ends (ticks) |
|---|---|---|---|---|
| Fists | 1.0 | 6 | 0.6 | 16 / 40 |
| Dagger | 1.3 | 9 | 0.7 | 16 / 40 |
| Sword | 1.8 | 14 | 1.0 | 18 / 45 |
| Mace | 1.6 | 15 | 1.5 | 18 / 46 |
| Flail | 1.8 | 16 | 1.5 | 19 / 47 |
| Axe (two hands) | 2.0 | 22 | 1.44 | 20 / 50 |
| Warhammer (two hands) | 2.0 | 24 | 1.73 | 20 / 50 |
| Staff (two hands) | 2.2 | 13 | 1.15 | 18 / 46 |
| Greatsword (two hands) | 2.3 | 21 | 1.38 | 20 / 50 |

The table is a foe's and a companion's weapon, its swing times a companion's (a foe's take seven eighths of the law,
below). A player's fights by the tiers the owner gave its Melee loadout, which `tiers.rs` holds
([[Each Weapon Type Is Rated in Tiers, and Players See Its Stats]]), each tier one number for every loadout; only its
blow's weight against Grace stays its class's. A player holding arms no loadout gives reaches a tenth further than the
table says, and bare fists reach 1.0 m for everyone ([[A Player's Melee Weapon Reaches a Tenth Further]]).

| A player's | Low | Balanced | High | Very High |
|---|---|---|---|---|
| Damage, a blow | 10 | 14 | 18 | 24 |
| Speed, a swing start to end | 0.9 s | 0.75 s | 0.6 s | |
| Reach | 1.45 m | 2.0 m | 2.3 m | 2.6 m |
| Mitigation, a raised guard | 50° either side, a third through | 60°, a fifth through | 80°, a twentieth through, six tenths of the Grace | |

- **Swings.** A player's swing takes its loadout's Speed, its blow landing two fifths of the way, as DFO's third
  strike frame of five begins; a pair's hands take turns, its pace and blow its tiers' alone. DFO's swing law times
  everyone else's: five strike frames, each 0.2 s for a sword at the law's own pace, shorter or longer by the weapon's
  handling and a two-handed weight, the blow landing as the third begins. A player's companions swing in three
  quarters of that time ([[Melee Swings a Quarter Faster, Strikes All in Reach, and the Lock Lets Go Past 70°]]), a
  foe in seven eighths (`FOE_SWING_PACE`), so a person has a little longer to see a foe's blow come and parry it
  ([[A Foe's Plain Swing Takes Seven Eighths of Its Time]]). A foe's pair swings as its lone weapon. Holding the button
  swings again as each blow ends. A swing costs nothing, and while it is struck the fighter moves at a third of its
  pace. The player's swings chain the side cut (left), the overhead (down) and the thrust (up) in turn, starting over at
  the side cut after a second without a swing; a stroke that does not reach the locked foe gives way to the next in the
  chain that does ([[The Player's Swings Chain Side Cut, Overhead and Thrust]]). The page chooses it and the room keeps
  the same chain: a stroke asked out of turn becomes the chain's next, the page's own standing only where its view of
  the foe, within a quarter of a metre of a stroke's reach, could have chosen it (`chain.rs`,
  [[The Audit's Leftovers Are Fixed as Claude Suggested]]). A foe's strokes come by chance. Up thrusts half a metre
  further, in a narrow arc; down chops, heavier on Grace and half again on a guard; left and right sweep the widest arc;
  the diagonals slash between. A blow strikes every fighter of another side within its reach and arc (close in, almost
  any way it faces), near the striker's height, with no block between them, each taking the whole blow; the soft lock's
  target first, then the nearest. The host may ask a sweep to reach further than its stroke (`strike::struck`'s
  `further`): the room does for a Sword's Agile ([[Gear]], "Crafts").
- **Grace.** After Sekiro's Posture: what blows wear down and a rest mends. A player's is 100, a foe's its type's
  ([[Foes]]). A blow blocked takes its weight against a guard (a weapon's weight times ten, by its stroke's guard
  share: a chop's half again; a shield pays six tenths of it); a blow that lands takes its weight against Grace (the
  weight times ten by its stroke's share, half again from behind, a counter's twice). A swing, a dodge, a parry,
  running and a shot cost nothing. Once a second and a half pass with none lost, it mends a quarter of its whole a
  second, half again faster behind a raised guard, and slower as health falls: at half health three quarters as fast,
  at none half. A perfect dodge mends 15% of it at once. Nothing mends it past its whole.
- **Grace Felled.** At none the fighter is Felled: staggered for its weight's time (light 84 ticks, medium 72, heavy
  60, massive 48; a player is medium, 1.2 s), taking a quarter more from every blow. Its Grace stands whole as the
  stagger ends, and for three seconds after no blow that lands wears it, though a guard still pays. A blow that lands on
  an overreached foe fells it whatever its Grace; a foe winding up an iron blow loses none and is not felled by one.
- **The guard and the parry.** Holding the guard raises it; pressing it opens a parry window of a quarter of a second
  (15 ticks, [[The Prologue Is Reworked With Real Armour, a Bow, the Storm and No Elites]]; a foe's 9, as it reads a
  swing at the fight's pace, [[Foes]]), which stays open for its
  whole length even if the button is let go at once, so a tap parries. A blow that lands in the window, from within the
  guard's arc, is parried: it does nothing, its striker staggers for 54 ticks, the parrier's lock turns on it, and the
  parrier's next swing at it within that time is a riposte, twice as hard, which no guard stops (it does not also count
  the stagger's quarter more), struck through the deflect at once if a swing can start then, else the deflect plays on.
  A press within half a second of a window left unused opens none, so mashing the button does not parry. After the
  window the guard blocks: a blade's guard covers 60 degrees either side, a shield's 80; a blade lets a fifth of the
  blow through, a shield a twentieth; the guard pays the blow's weight in Grace (a shield six tenths of it); a
  player's guard is their loadout's Mitigation instead (above), its parry still as wide as a blade's or a shield's
  whatever its Mitigation, its arc as wide as its trim says at least, and a blow it cannot pay for breaks it: the
  fighter is
  Felled, half the blow through. Guarding, a fighter moves at under half its pace. Iron blows and shots are never
  parried, iron blows never blocked, and shots blocked only by a shield.
- **The dodge.** A press dodges: a low, fast hop (3 m/s up, 10 m/s along) the way the keys point, or straight back with
  none, landing about 3 m away. It costs nothing, needs the ground under it, and is not taken on horseback. The
  rules face it to the soft lock's target if there is one, so a fighter hops aside still facing its foe, its guard and
  its back where they were; its figure is drawn facing the way it hops, so its roll goes that way
  ([[A Locked-On Dodge Rolls the Way It Goes]]). Blows pass through it from 1 to 18 ticks after the press; one that
  lands within 12 is a perfect dodge, mending 15% of the fighter's Grace and earning a counter: the next swing within
  48 ticks strikes half again as hard and twice as heavily. A dodge cancels a swing's wind-up or its follow-through
  (never the blow's own tick), a bow's draw, and a flinch from its eighth tick; a swing, a guard or another dodge may
  follow it 18 ticks after the press, as it lands. The movement rules carry the hop with no steering, so it slides along
  a wall and falls off a ledge, and never catches a lip.
- **Blows that land.** A player struck flinches for a quarter of a second, losing a swing's wind-up; a foe stands
  through a blow until its Grace is felled. A blow on a player already flinching does not start the flinch again, and
  a blow in a swing's follow-through or a reload does not flinch at all (that would end it sooner).
- **Presses kept.** A press of the attack, the guard, the dodge or the drink is kept 8 ticks: one made while the fighter
  is busy (a dodge on a blow's own tick, a guard late in a wind-up, a swing in a dodge's air) is acted on as soon as it
  can be, and a click in a weapon swap is kept until the swap ends ("The swap", below). A click with the weapon put away
  draws it and swings it on the same tick ([[The Drawing Click Swings, and the Player's Own Hits Show at Once]]). The
  newest press wins over a button only held: a click of the attack swings out of a held guard, and a riposte is struck
  through one. A click that cannot swing yet, riding off the ground or in a swap, holds no guard
  down: the guard rises and stays up until the swing can start. A swing, a guard, a draw or a shot starts only with the
  hands free, on foot or in the air, never hanging from a lip, climbing a wall or going over one ([[Movement]]). The
  guard, held or pressed, cuts a swing's follow-through short once its blow has landed, as the dodge does.
- **What hands hold.** A fighter takes up new arms only at rest: never in a guard, a draw, a reload or a swing's
  wind-up, and a swap cuts a swing's follow-through to rest ("The swap"). Arms no one could hold (a gun beside a blade,
  a two-handed weapon with a shield) are bare hands.
- **The swap.** A weapon changed for another, as one loadout for the other, or put away starts a swap of 24 ticks
  (0.4 s), in which no blow or shot starts; a guard and a dodge still do. Once a swing's blow has landed, hit or miss, a
  swap cuts its follow-through short, as the guard does, so a blade's blow is followed by a shot as the swap ends
  ([[Ranged Picks Off and Melee Kills, After Vermintide]]); one asked for in the wind-up begins as the blow lands. A
  weapon taken up from bare hands is drawn at once, but a swap begun as another was put away runs on. A click made in a
  swap is kept until it ends, however early, and its swing starts on the tick the swap ends, once, with the stroke the
  chain gives the new weapon ([[A Click During a Weapon Swap Swings as It Ends]]); the page predicts it by the same
  rules, so the first person and the figure swing on that tick. A trigger pulled in a swap to a ranged weapon fires then
  if it is loaded, as a pull at rest does, and does nothing if not. The newest press wins: a guard, a dodge or another
  swap pressed after the click lets it go, and a click after them is kept. A blow that sets the fighter reeling (a
  flinch, a stagger, a fall) stops the keeping: the click runs out in 8 ticks as any press does.
- **Gear's trim.** A fighter carries what its armour and the loadout it has drawn trim of these numbers ([[Gear]],
  "Perks"; the other loadout trims nothing until it is drawn): what a perfect dodge mends (and again with a weapon
  drawn, and Veiled) and what a guard's blow takes; how fast Grace mends, and again below half health; a reload's time,
  a bow's draw to full power and the pace kept while aiming; what its blows do (a riposte, a counter, an aimed shot,
  the Grace they take, what a guard lets through and pays, how long a fell they cause lasts); how blows land on it (the
  Grace they take, and again with a weapon drawn; from behind; telegraphed, through a guard as well); the Grace it is
  given back, which the room adds (a blow of its that lands, a kill, a parry, a block); and the least arc its raised
  guard covers either side, its parry reading as wide (the Greatsword's Broad Guard: a shield's 80 degrees; [[Gear]],
  "Crafts"; [[Every Weapon Type Has a Craft, and an Atheric's Own Replaces It]]). Nothing trimmed is these
  numbers; a foe's never are. A riposte is the stagger's own answer: the stagger's extra harm, and a striker's trim on a
  staggered foe, never count in it. A snapshot leaves the trim out of each fighter; the room sends a player theirs with
  their gear, and their browser puts it back before it predicts them. A fighter stood again after death keeps its trim.
- **Numbers that are none.** A look, a push or a pitch that is not a number is never taken: the look keeps the aim.
- **Death.** At no health a fighter dies and lies where it fell. One killed on a wall or hanging from a lip lets go
  and falls first.

## The soft lock

As in Soulframe, there is no button. Each swing or guard takes the foe best ranked for it (by nearness to the look
within 70 degrees and nearness within 9 m, in sight, by equal shares), but keeps the one it holds unless another ranks
clearly better, so it does not flick between neighbours; one that strikes a fighter with no lock is taken too, and a
parry turns the lock on the parried. A blow that lands on several leaves the lock where it was. While it holds, and
while the look is within 70 degrees of it, the fighter's swings turn after it in their wind-up (540 degrees a second, if
it is within the weapon's reach and 2.5 m) and its guard turns to face it; turned to face another, the guard follows the
look. The dodge faces it, though its figure is drawn rolling the way it goes. It lets go when the foe dies, is past
15 m, has been out of sight for a second and a half, or the fighter's look leaves the 70 degrees it takes within, at
once. The camera stays its player's.

## Foes' telegraphed blows

A foe may wind up a telegraphed blow, as DFO's TELL draws them (which foe, when and which shape is its brain's:
[[Foes]]): a shape on the ground it stands still through, landing on whoever's feet stand in it when the wind-up ends,
within a blow's height of the foe and with no block between them (a charge's height and a leap's both from where it
comes down, a leap's line from there too, a charge's from where it set off, so a wall it runs into never shields a body
pinned before it). A lunge and a charge are lanes ahead, a sweep an arc, a slam a disc just ahead, a ring an annulus
safe at the foe's feet, a leap a disc where its target stood, and an aimed shot the line its arrow flies. A lunge and a
charge turn after their target through the first half of the wind-up, and never once a charge has set off. A charge
crosses its lane and a leap flies to its disc as the wind-up ends. A feint is cut short. A non-iron blow can be parried
or blocked by a fighter facing the foe; an iron one, winding up a fifth of a second longer, must be dodged, and an iron
slam or ring knocks down. A blow that finds no one leaves its foe overreached for its shape's punish (longer for iron,
half again after a perfect dodge), taking 1.3 times more and staggered by the first blow landed. A Lattice foe's
blows are drawn through their tell, strike and landing, and its shots as its crystal's tracers ([[Lattice]],
[[The Lattice Is Shaded Darker, With Detailed Attacks and Projectile Tracers]]).

| Shape | Wind-up (s) | Ground | Damage |
|---|---|---|---|
| Lunge | 0.7 | a lane 4.5 m by 1.2 m | x1.5 |
| Sweep | 0.8 | an arc of 3.2 m, 65 degrees either side | x1.25 |
| Slam | 0.9 | a disc of 2 m, 1 m ahead | x1.75 |
| Ring | 1.0 | 1.6 m to 4 m about its feet | x1.5 |
| Charge | 0.9 | a lane 9 m by 1.6 m, crossed in 0.45 s | x1.5 |
| Leap | 1.0 | a disc of 1.8 m where its target stood, flown in 0.35 s | x1.6 |
| Aimed shot | 0.6 | its arrow's line, 0.5 m wide | x1.4 |

## Shots

A bow, a crossbow or a gun raises no guard: the guard's button fires it ([[Ranged Weapons Aim and Fire]]).

- **A quick shot.** A pull of the trigger at rest fires at once, a bow with no draw. If the soft lock holds a foe, or
  takes one as the trigger is pulled (as a swing takes one), and the look is toward it (within the lock's 70 degrees),
  the shot flies at its chest, an arrow or a bolt laid high enough for its fall over the flight; with none, or one the
  look has turned from, along the look. Holding the trigger fires again as the weapon reloads.
- **An aimed shot.** Holding the aim raises the weapon: the fighter moves at half its pace with no running, its lock
  lets go and takes none, and it faces where its player looks, through its reload too while the aim is held
  ([[Aiming, the Figure Faces Straight Ahead]]). A fresh pull fires onto the aim's mark, the point under its player's
  crosshair, an arrow laid for its fall; with no mark, along the look, and with one inside the fighter's own
  round across the ground (looking straight down at its feet), down onto it along the look's bearing. A player's
  aimed shot strikes its loadout's Damage (table below), and a quick shot half of it (`QUICK_POWER`), so without perks
  every Ranged weapon's quick shots strike less a second than any Melee loadout's blows
  ([[Ranged Picks Off and Melee Kills, After Vermintide]]); a crossbow's or a gun's aims at once, a bow's by its draw,
  from a quick shot's power at none to twice it at a full second. A foe's drawn shot strikes the weapon's whole damage
  times its might (a ball two thirds of it, below). Letting the aim go lowers the weapon unfired.
- **In flight.** An arrow flies at 45 m/s and a bolt at 55, each falling 6 m/s² as it flies, until a block, the
  ground the room stands bodies on (a node's land, its hills included), a dungeon's wall where it first enters one,
  or a body stops it; a pistolet's or
  thunderlock's ball reaches 60 m along its line at once from a player's gun, and flies from a foe's, at 70 m/s and
  110 m/s, so it can be dodged; a foe's ball strikes two thirds of its gun's damage (`FOE_GUN`), so an Elite
  Marksman's aimed shot fells a player of its level in three, not two. A foe's arrow and bolt strike whole. A body is an
  upright cylinder 0.35 m across its middle (0.7 m wide) and 1.8 m tall; a shot strikes only what lies ahead of where it
  flew from, and one coming down over a head meets its top. One loosed inside the ground (a cliff's face) stops where it
  is loosed.
- **Drop-off.** A player's shot strikes less the further it flew, by its loadout's Range: whole out to a first
  distance, falling evenly to half by a second, and half beyond (table below); the room weighs it where the shot lands,
  with Point Blank and Long Shot ([[Gear]], "Perks").
- **Reloading.** A player's shot comes again by its loadout's Reload speed, firing frames and reload together: every
  2.4 s at Low, 1.8 s at Balanced, 1.2 s at High; a bow draws to full in its Balanced second. A double pistolet fires
  its right, then its left once the right's firing frames have played (0.5 s, the pistolet's in first person), and only
  then reloads both. A foe's comes again after its weapon's own firing and reload: a bow's 0.6 s, a crossbow's 1.6, a
  pistolet's 1.9, a thunderlock's 2.2, a double pistolet's both 2.85. While a quick shot's weapon reloads it stays
  pointed where it fired; an aimed shot's faces the look.
- **Ammunition.** A player's fighter carries the shots its Ranged weapon has left, which their gear keeps ([[Gear]],
  "Ammo"); each shot spends one, a double pistolet's right and left one each, and at none a pull fires nothing, quick
  or aimed, though the weapon is still raised. The room sets the count from the gear before each step and the browser
  predicts it with the fighter, so both refuse the same shot. A foe's weapon never runs dry. Reloads are as above.
- **In an element.** The player's own shots, and the blows they land for harm, take their weapon's element
  ([[Weapon Glow]]).

| A player's | Low | Balanced | High | Very High |
|---|---|---|---|---|
| Damage, an aimed shot (a quick one half) | 20 | 24 | 30.7 | 36 |
| Range: whole out to, half by | 10 m, 25 m | 20 m, 40 m | 35 m, 60 m | |
| Ammo | 10 | 16 | 30 | |
| Reload speed, a shot every | 2.4 s | 1.8 s | 1.2 s | |

Which tier each loadout has is the owner's
([[Each Weapon Type Is Rated in Tiers, and Players See Its Stats]]), held in `tiers.rs`.

A foe's arrow strikes 18, a bolt 26, a pistolet's ball 30 and a thunderlock's 45 (a ball two thirds of it, above), a
double pistolet's each 25.5. Every damage here is before the room's half again on a foe ([[Gear]], "In the rooms"), so
the weapon's page shows a player's half again: a Balanced blow 21, a Balanced aimed shot 36.

## Statuses

A fighter holds the statuses it is given ([[Arts and Loadouts as Claude Shapes Them]], "Verbs and statuses"), each
with its ticks left and who gave it. Each runs down a tick every time its fighter steps, so a browser predicting its
own player runs it down alike. A status given again is refreshed to the longer of the two, never stacked. The room
gives every one through one door, `Room::give`, for the status's own time unless its giver says.

| Status | What it does | Lasts |
|---|---|---|
| Crit | Every blow and shot its fighter lands is a crit, which deals 1.5 times; what struck a blow may also mark it a crit | 5 s |
| Expose | Its fighter takes 1.15 times from everyone | 6 s |
| Charge | Cuts what its fighter was doing, as a stagger of its own cause, and holds it still: no action, no step. It counts as staggered, so it takes a quarter more. Given while its fighter is staggered by another cause, down, overreached or reloading, it waits, still, for that to end, then holds for its whole time. None begins while one holds, or for 3 s after it has held | By rank: Minor 2 s, Major 1.5, Elite 1, Miniboss 0.6, Boss 0.4; a player's as a Minor's |
| Haste | Its fighter moves 1.3 times as fast on the ground, and attacks as much faster: a swing (a lash's crack among them), a bow's draw and a reload take their time over 1.3, each to the nearest tick and never under one ([[Haste Speeds Attacks, Arc Lash Is Aimed, and Dusk Daggers Hit Twice as Hard]]) | 6 s |
| Linked | Heals 8 health at each second of the room's clock, a player told of it as a spell's heal, and its fighter deals 1.3 times | 3 s |
| Tempest | Holds its fighter aloft in its Anima: it glides at three quarters of its pace and its hands cast, so it neither jumps, dodges, swings, guards, shoots nor drinks, takes half of each foe's hit (a boss's mechanic, its roar into a phase among them, and harmful ground whole), and a guard, a parry, a draw or a weapon's swing in hand ends as it takes hold, the swing's blow never landing ([[Arts]]) | The Anima's time |
| Lashes | Holds the Shadow Lashes in its fighter's hands: each swing is a crack, the hands taking turns, its blow 9 ticks in and the next able 24 ticks in (7 and 18 under Haste), at full pace, judged as the spell, which no guard stops; it neither guards nor shoots, and a guard, a parry or a draw in hand ends as it takes hold ([[Arts]]) | The Anima's time |
| Veiled | Foes do not notice it, take it as a target or aim at it, and a foe fighting it lets it go; a wind-up already under way still lands. Its swing landing within 60 degrees of a fighter's back is a crit. Its own blow or shot ends it, and so does casting any spell but Vanish: the veil holds through the tick that blow lands or that spell is cast, and is gone the next | 4 s |

- **Weighing a blow.** The room weighs a blow's damage as it settles it, whatever struck it: a crit's 1.5, its
  striker's Linked (as the striker stands then), its defender's Expose and, for a foe's hit, its defender held aloft
  by a Tempest (0.5), each multiplying the others, before a foe's shield takes its share. Only a swing makes a Veiled
  backstab. The event it tells says whether the blow was a crit
  (for a hit, a block or a guard broken) and the element it carried: a weapon's own, a spell's Art's, none for a fist;
  a kill's event carries the killing blow's ([[Server]]). It says how the blow was struck: a swing, a riposte, a
  counter, a telegraphed or iron blow, a shot, a spell, or an Atheric's leap, burst, bite or shot struck again
  ([[Gear]], "Atherics"); a leap's, a burst's and a shot struck again's say too which fighter they came from.
- **Haste in the movement rules.** The movement rules step a body at a share of its pace on the ground; a Hasted
  fighter's share is 1.3, one aloft in a Tempest 0.75 (both, their product), everyone else's 1, so a browser
  predicting its player moves them as the room does. A Hasted player's figure is lit round its edge in Volt, and
  leaves no trail ([[Arts]], "Statuses";
  [[Volt's Boost Lights the Character, House Pieces Drop in Dungeons, and a Lip Hangs as Caught]]).
- **A foe walking home** sheds its Expose and its Charge, with the Charge's stagger and the immunity after one, as it
  turns home, so its next fight is fresh ([[Foes]], "The leash").
- **The Arts** give statuses through the same door: Quicken's Haste, Arc Lash's Charge, the Sunwell's Linked,
  Expose from the Shadow Lashes, Dusk Daggers and Overload, Crit from Momentum and Resolve, Vanish's veil ([[Arts]]). So
  do the weapons' verbs and the Atherics' perks ([[Gear]], "Verbs" and "Atherics").
- **The weapons' perks** give them through it too, as a player's blow lands on a foe or the foe falls ([[Gear]],
  "Verbs"): Expose from Exposing Strikes and Marked Shot, Charge from Thunderclap and Shocking Rounds, Crit from Keen
  Eye; Exploit makes a swing on an Exposed foe strike 25% harder. Each is the perk of the loadout the blow came from,
  never of a spell. None is in the trim: a browser sees them only as the room sends its player's statuses. So do the
  weapons' Crafts ([[Gear]], "Crafts"; [[Every Weapon Type Has a Craft, and an Atheric's Own Replaces It]]): Charge from
  Concuss and Stopping Power, Expose from Volley; Duelist, Flurry, Crescendo and Full Draw mark a blow a crit as it is
  struck or loosed.
- **A Craft's chance** (Crescendo's crit, Full Draw's) is the room's alone, rolled on its own dice, its secret seed and
  its clock, as the foes' choices and the drops are: no page can repeat, steer or foresee it
  ([[Every Weapon Type Has a Craft, and an Atheric's Own Replaces It]]).
- **On the wire.** A player's statuses travel in their fighter's numbers, after its action's: their browser predicts
  its own from them, and another browser reads a player's veil there. A foe's Expose, its Charge and the immunity after
  it cross with the foe ([[Server]]). Foes' plates and the player's vitals show them ([[Interface]]), and the
  [[Test Ground]] gives each one to try but Tempest and Lashes, which come only with their Anima.

## Healing charges

A player holds three healing charges, and drinks one with `3` ([[Three Healing Charges, Refilled by Blows and Kills]]).
A foe never drinks.

- **The drink.** A press begins it only at rest, standing on the ground and on foot, out of a loadout swap, with a
  charge held and health short of its most; it is kept 8 ticks as any press, so one made in a swing's or a dodge's
  last 8 ticks begins as it ends. It lasts a second (60 ticks), in which the player walks, never running or jumping
  (Haste still quickens the walk), facing the look, the weapon put away, and casts no Art ([[Arts]]); none
  begins aloft in a Tempest, whose hands cast. As it
  ends it spends its charge and gives back 40% of the player's most health, never past the most (half that under a
  run's Exposure, as every heal on a player, carried in the trim the page predicts by: [[Activities]]), and the room
  tells the heal. A blow that lands cuts it short with its charge kept, as it flinches the drinker; a stagger, a fall
  and a Charge's hold cut it too. Leaving the ground (a climb begun, a fall) or taking the saddle puts it down, and one
  ending at full health (a spell topped the player up) or with no charge left heals nothing: each keeps what it
  holds. A dodge does not leave a drink: one pressed in its last 8 ticks hops as it ends, and a drink pressed in a
  dodge never frees it early. Foes take no notice of a drink.
- **How it looks.** The figure plays the forge's `quaff` by the drink's progress, four frames over its second: the
  flask taken from the belt, raised to the chin, tipped up at the lips with the head back, lowered before the chest; on
  the ground at a walk it plays `quaffwalk`, the same frames on the walk's legs, where the look is drawn whole in it,
  else the standing quaff ([[Sprite Forge]]). The flask's red draught glows in the art. Where the forge draws no quaff,
  or the look wears a layer the quaff leaves out, the figure stands or walks with its weapon put away. Another
  player's figure shows the move their own page shows. As the room tells the heal, the drinker's light comes in the
  healing charges' red, drawn in cells as Mend's is and gone in a second (`combat/healLight.ts`,
  [[The Heal Is a Subtle Swirl]]): a faint ring glints at the feet for its first quarter, and six small motes and three
  small crosses swirl up round the figure, each leaving the feet in its own time and turning round it once and a quarter
  to just over the head, before the figure on the near side of the turn and behind it on the far, red, then pale red,
  then a single cell of pale pink that goes out, never in the blood's dark. Through the drinker's own eyes the figure's
  light is not drawn: a faint red light comes in from the screen's edge in six held steps, warm red at the rim paling
  inward, with motes drifting up its sides in a gentle sway ([[First Person]], [[Interface]]). Reduced motion keeps only
  the still glint and the edge held at one faint light: nothing circles, rises or pulses.
- **The meter.** Each blow a player lands on a foe, to its health or its shield, by a swing, a shot or a spell, fills
  their meter toward the next charge by the share it took of the foe's most health and most shield together, times
  half the share its rank's kill gives; a companion's or a boarding hand's blow fills its leader's, as its XP is
  theirs. A kill adds the kill's share whole to every player whose blow, or whose companion's, landed on the foe in
  its last 10 s while it fought, as its XP and drops are shared: a third of a charge for a Minor or a Major, two thirds
  for an Elite or a Miniboss, a whole one for a Boss. So a Minor fought whole gives half a charge, an Elite a whole one,
  and a Boss half a charge over its health and a whole one at its end, besides its adds'. A full meter is a charge;
  none come past three, and the meter stands empty while all three are full, but while a drink is under way the
  charge it drinks counts as spent: the meter fills to one whole and becomes a charge as the drink spends one. As a
  share of the foe's own health it is the same at every level and difficulty. A blow on a foe walking home to its
  post, its fight given up, fills nothing and counts toward no kill. A cast under way holds off a drink press.
- **Full again.** A player comes into every room, Overlook and the town included, with all three, and stands again
  after death with all three, revived or respawned ([[Revives]]); but one whose character left a room within two
  minutes comes back with the charges and health it left with, so leaving and coming back heals nothing
  ([[Server]], [[The Audit's Leftovers Are Fixed as Claude Suggested]]).
- **On the wire.** The charges, the meter and the drink's press kept and held cross in the fighter's numbers after its
  ammunition; the drink is an action of its own, so another browser sees it, and the intent's last number asks for
  one. The room fills the meter as it settles each blow; the browser predicts the drink, and takes the charges and the
  meter with its fighter. The vitals show them ([[Interface]]). The page fetches `room.wasm` at an address naming the
  protocol version, which hashes these layouts ([[Server]]), and refuses rules that count a fighter's, an intent's or
  a glance's numbers otherwise than it does; another player's figure puts its weapon away as their snapshot shows the
  drink.

## Why these numbers

The timings are set against shipped games and what a person can do, measured or stated by their makers:

| Ours | Set beside | Why |
|---|---|---|
| Parry window 15 ticks (250 ms) from the press, kept if let go | Sekiro's deflect 200 ms; Lies of P 155 ms; Stellar Blade 150 ms | A read of the blow a little kinder than those games', as the owner asked; a tap counts, as theirs does |
| No window for 30 ticks after one unused | Sekiro and Lies of P reset after 500 ms | Mashing does not parry; the guard still blocks |
| Dodge safe 1 to 18 ticks (300 ms), perfect within 12 (200 ms) | A backstep or quickstep's 230 to 300 ms; Stellar Blade's perfect dodge 150 ms, more with upgrades | A short hop; the perfect stretch a little inside the parry window, so the two reads feel alike |
| Grace mends a quarter of its whole a second after 1.5 s untouched, half again behind a guard, slower hurt; a felled fighter whole again as its stagger ends | Sekiro's Posture, which settles faster guarding and slower at low vitality, and resets after a break | Seven of a sword's chops, as a foe strikes a raised guard, fell a player's; a parry costs nothing, so it is what keeps Grace whole |
| A sword's blow 18 ticks (300 ms) after a player's press; a foe's 21 (350 ms) after its swing begins | For Honor's quickest light, 400 ms, "reactable" | A foe's swing can be answered by a person who watches for it, as the owner asked a little more easily than a player's is by a foe |
| A press kept 8 ticks | Fighting games' 5 to 10 frame buffers | A press a moment early is not lost |
| Lock takes within 9 m and 70 degrees; lets go past 15 m, after 1.5 s unseen | FromSoftware's 15 m lock and its keep time; God of War's on-screen targeting | Holds through a moment behind a pillar, and follows the look |

A person reacts to what they see in 200 to 250 ms at best, more with a choice to make. Each blow is judged against
the defender as their own screen showed it, so a player's lag never shortens these windows. Foes are held to the same
human limits, read at the swings' pace ([[Foes]]).

## Limits

- Gear's power and the rest of its perks reach a blow in the rooms ([[Gear]]): a fight stepped alone, with no room, has
  its trims but not those.
- Running, climbing and swimming cost no Grace.
- A reload is not cut short by a dodge; a press made in one waits for it to end (8 ticks at most).
- Statuses run down as their fighter steps, a tick for each of its player's inputs, not by the room's clock: inputs
  taken to catch up after a stall (three a tick at most) run them down faster for a moment. It stays bounded, and a
  browser predicting its player runs them down alike.
- No hit-stop: the rules step in fixed ticks for everyone, so a blow cannot pause them; the Test Ground holds only
  the drawing ([[Test Ground]], [[The Attack Feel Is Tried in the Test Ground]]).
