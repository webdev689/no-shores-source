---
type: system
status: live
code:
  - crates/naval/src/ballistics.rs#elevation_for_range
  - crates/naval/src/ballistics.rs#segment_entry
  - crates/naval/src/guns.rs#SWIVEL
  - crates/naval/src/guns.rs#loaded
  - crates/naval/src/guns.rs#bore_m
  - crates/naval/src/random.rs#Mulberry32
  - crates/naval/src/arms.rs#SLOOP_ARMS
  - crates/naval/src/gunnery.rs#volley
  - crates/naval/src/gunnery.rs#zone_radius
  - crates/naval/src/damage.rs#shot_harm
  - crates/naval/src/shots.rs#step_balls
  - crates/naval/src/shots.rs#stop_of
  - crates/naval/src/captain/mod.rs#Captain
  - crates/naval/src/captain/engage.rs#engage
  - crates/naval/src/captain/aim.rs#captain_guns
  - crates/naval/src/captain/aim.rs#Judgement
  - crates/naval/src/captain/odds.rs#odds
  - crates/naval/src/fight.rs#Fight
  - crates/naval/src/fight_helm.rs#sail_hurt
  - crates/naval/src/boost.rs#Boost
  - crates/naval/src/fight_step.rs
  - crates/naval/src/fight_barrels.rs#FireBarrel
  - crates/naval/src/guns.rs#BARREL
  - crates/naval/src/arms.rs#side_for_bearing
  - crates/naval/src/laying.rs#preview
  - crates/naval/src/laying.rs#on_water
  - crates/naval/src/ram.rs#ram_blow
  - crates/naval/src/ram.rs#overlap
  - crates/naval/src/fight_ram.rs
  - crates/land-wasm/src/fight.rs#fight_step_json
  - client/src/editor/naval.ts#Naval
  - client/src/editor/fighting.ts#Fighting
  - client/src/editor/aim.ts#lookReach
  - client/src/editor/aim.ts#sideForBearing
  - client/src/editor/aim.ts#aimLook
  - client/src/editor/aimCamera.ts#AimCamera
  - client/src/editor/aimCamera.ts#batteryEye
  - client/src/editor/aimCamera.ts#endEye
  - client/src/ships/fireBarrels.ts#barrelMarks
  - client/src/editor/shipClear.ts#orbitClearance
  - client/src/editor/shipClear.ts#swingOf
  - client/src/editor/naval.ts#aimOf
  - client/src/ships/aimView.ts#AimView
  - client/src/game/seaSight.ts#aimLineOf
  - client/src/ships/effects.ts#Effects
  - client/src/ships/fightFeel.ts#FightFeel
  - client/src/rules/feelEvents.ts#feelOf
  - client/src/ships/shipHarm.ts#ShipHarm
  - client/src/ships/harmDrawn.ts#harmedCanvas
  - client/src/ships/flotsam.ts#Flotsam
  - client/src/ships/fightSounds.ts#playCues
  - client/src/ships/markView.ts#MarkView
  - client/src/ships/shotPictures.ts#ballPictures
  - crates/naval/src/fight_begin.rs#meet
  - crates/naval/src/wire.rs#view_numbers
  - crates/room/src/hostiles.rs#Hostiles
  - crates/room/src/hostiles.rs#BUMP_M
  - client/src/game/seaHostiles.ts#hostileUnder
  - crates/room/src/friendlies.rs#Friendlies
  - crates/room/src/threat.rs#held_pace
  - client/src/game/seaCombat.ts#SeaCombat
  - crates/naval/src/night.rs#night_sight
  - crates/room/src/clash.rs#light_fight
  - client/src/ships/shipCrew.ts#captainInFight
  - crates/naval/src/ranks.rs#SCALES
  - crates/naval/src/ranks.rs#Commission
  - crates/room/src/sighting.rs#rank_for
  - crates/room/src/sighting.rs#sight_for
  - crates/room/src/sighting.rs#come_out_for
  - crates/room/src/chart.rs#Charted
  - crates/room/src/clash.rs#Clash
  - crates/naval/src/fight_begin.rs#among
  - client/src/ships/shipBars.ts#placeShipBars
  - crates/naval/src/rigging.rs#Rigging
  - crates/naval/src/rigging.rs#masts_of
  - crates/naval/src/fight_events.rs#Event
  - crates/naval/src/captain/odds.rs#wary_takes
  - crates/room/src/battle.rs#Fights
  - client/src/game/seaWord.ts#SeaWord
  - crates/naval/src/fight_begin.rs#ambush
  - client/src/game/prologue/fightAtSea.ts#StoryFight
  - client/src/ships/fightLamps.ts#FightLamps
---
# Naval Combat

Broadsides, bow guns, fire barrels and rams, between players' ships, each in the hull its player sails
([[Shipyard]]), and the enemy factions' captains, each in its rank's hull: DFO's naval combat, rebuilt in Rust
([[Pick - Sailing and Naval Combat]]) on the [[Sailing]] crate's ships. The owner fights one
captain alone in the [[World Editor]], or with other players in a fleet room on the [[Server]]. At sea a fight ends
in a sinking and what floats, or in a captain striking and a boarding; a player who loses washes up at a port city,
and the damage stays until repaired ([[The Sea Is a Patrol Zone, and the Ship Is Gear]],
[[The Waters Come From the Islands]], [[Hulls]], [[The Sea's Fights, Waves and Close Views Get a Detailed Pass]],
[[The Sea Fight Looks and Aims as DFO's Does]]). A ship is "it" ([[Ships Are It, Not Her]]).

## The fight

A fight holds any number of ships by number, each sailed by a player's orders or by a captain's mind, and flying the
players' flag or a faction's (the Grey Tithe's). A captain of the players' faction, a friendly ship of the traffic,
flies their flag (`Flag::numbered`). Each tick, in this order: each player's ship steps once
for each of its orders taken (late orders catch up; with none it lies as it was, riding the swell), each captain
steers and sails, hulls that overlap are pushed apart, each player's stem may ram, the guns load, the captains fire and
then the players, the balls fly, fires burn and sinking ships go down, each player's hands mend their ship, and a
captain who has sunk, or lies past every ship they may fight and is not fighting, leaves the fight. A player's ship's
step under its hurts is one pure function (`sail_hurt`), which a browser predicting it runs too.

Its guns, the balls striking and falling in the sea, and a ship breaking up are heard where each happens, through the
sea's soundscape ([[Ambience]]).

## How it works

- **A ball** is a point under gravity alone (9.81 m/s², no drag), leaving its gun at the gun's speed plus the deck's
  way. Its flight is a closed form of its launch, swept as a segment from where it was to where it is, so no step bends
  a shot or tunnels one through a hull.
- **A gun is laid, not pointed.** A battery fires along its own fixed way, as DFO's do
  ([[DFO's Ship Aim and Guns in All Four Directions Come Over, the Helm Lesson Is Overhauled, and Fights Begin Close]]):
  a broadside square to the hull, the bow guns dead ahead; the ship is the traverse. The gunner sets only the range, and
  the low arc that lands there is found within the carriage. Each gun's mouth rides
  the ship's heel; the lay stays its upright hull's. Every ship's guns, a player's and a captain's
  ([[Captains Lay Gun by Gun, and Each Ship's Aim Follows Its Guns]]), are each elevated for that range from their own
  port and deck (`Lay::laid_on`), so a second gun deck throws as far as the first, and a captain's misjudged range is
  as far off at every gun. Square, a battery longer than the ship it fires at throws its end guns' balls past that
  ship's ends, the more so as the range opens.
- **The guns** are DFO's swivel, in four batteries: three a side on the Sloop, its hull's own on the rest; a bow gun
  0.35 m to port of the stem on the Sloop and the Schooner, two chasers 1.15 m either side of it on the Brig and the
  Frigate; and one barrel mouth on the centreline past the stern. A swivel throws 55 m/s, -10 to 14 degrees, 149 m at
  most from the ship's deck. A battery ripples 0.09 s a gun, each ball from where its port is by then, scattered by the
  volley's seed (more for a poorer gunner). A bow gun throws a whole Sloop's ball on every hull. The look picks the
  battery (`side_for_bearing`): the bow within 35 degrees of the bow, the stern from 140, else the beam it lies on.
  Each battery reloads on its own clock: a captain's 4 to 7.2 s by its crew left; the player's Sloop's ten hands load
  its guns in 5.6 s whole, up to 10.1 s with none left ([[Crew]], "Hands"), another hull at its class's pace
  ([[Shipyard]]).
- **Fire barrels** (`fight_barrels.rs`, `BARREL`): a ship carries 4, and a release with the look astern rolls one over
  the stern, the next ready 1.2 s later, whatever its crew; none left, the release is refused. A barrel lands 1.5 m
  astern of its mouth and floats there, drifting with the wind at a tenth of its speed; armed after 1.6 s, it bursts on
  the first ship of another flag whose hull it lies within 7 m of (never the one that rolled it), and one that meets
  none sinks after 90 s. Its blast is a hull hit of 45, half again in a sea fight and through both ships' gear as a
  ball's is, halved for a braced crew, and it always sets a fire that burns 2.5 hull a second for 12 s. A stern lay
  shows each barrel's fall from its mouth to where it lands, a 2 m mark there, and is never on target.
- **The loads** are round, grape, chain and heated shot, with DFO's factors over round shot: grape is slower and wider
  and kills men (less as its flight lengthens), chain tears canvas, heated shot sets a ship alight. A loaded side drawn
  for a new load takes half its reload; one loading keeps its progress.
- **A look on a ship** lays for the point it meets (DFO's `lookOnShip`): the look's ray from the aim's eye is tested
  against the ship's hull's box and its standing sails' boxes (none where a mast has fallen, as a ball passes there)
  out to the laid gun's longest throw and 60 m, the nearest entry taken.
  The side is laid on that point, its range out along the fire and its own height. A look on the ship's canvas lays
  chain for that very point and every other load for its hull's middle. The point is led along the fire by the ship's
  way over the ball's flight there. A look that meets no part of the ship lays for where its ray meets the water
  (`on_water`; the ground where it is dry), the swell felt as a ball laid there would come down on it (DFO's own flight
  time out to it), so the balls come down under the sight whatever the swell: the ray is felt on toward the water in
  steps no swell rising 0.4 m a metre could meet, until it stands within a centimetre of it, 64 steps at most, out to
  the laid gun's longest throw and 60 m. A look level or over the horizon, one past that, and a look with no ray lay for
  the water's range on a sea at rest at the ship's heave; so does a ray from an eye
  more than 100 m from the player's own ship (`LOOK_EYE_M`: the fight camera's 75 m out from 6 m over it, and the way
  the ship makes meanwhile), so no page lays on a ship by looking from beside it
  ([[The Server Is the Authority Over Everything]]). Whatever the ray meets, the side fires square to the hull, its
  elevation within its guns' carriage. A release fires that same lay, felt on the water of that tick, scattered as its
  guns' own however long it was held, as DFO's is; the preview's landing zone is as wide as the volley scatters, as
  the ship's fitting trims it.
- **The aim shows each gun's end**: its ball, unscattered, flown by the same law a fired ball flies by (in the fight's
  ticks) with the target where its way will have carried it by then, to where it stops. The lay is on target only when
  one of those balls meets the target, canvas or hull. Its landing zone's radius is DFO's: half the width the crew
  scatters the gun's yaw across at the splashes' mean range (at least 2 m wide), and never under 1.6 m.
- **What stops a ball** is the first hull of another flag, water or ground it meets: a player's ball passes through
  another player's ship, and a captain's through any ship of the captain's own faction. A ball tears through any canvas
  it crosses (once a ship) and flies on. The water is the swell's surface under it, and the ground the land's, sampled
  every 4 m.
- **The harm** of a ball is half again DFO's (`FIGHT_HARM`, [[Ships Sail and Hit Half Again Harder in Sea Fights]]): by
  where it struck (holed within 1.1 m of the water under it, 40% more; the hull above; the canvas), 85 to 115% by its
  own roll. A captain's men stand 1.6 blows each, a player's crew 3.2.
- **A ship** has hull, canvas and men. A captain strikes at their rank's share of their hull (a Major's quarter) or with
  no men left. Any ship, the player's too, goes down over 20 s at none (`Sinking`, then gone), listing and trimming
  by its seed (a player's by none) and settling slowly, then fast; going down, its guns are silent and its helm takes
  no orders. The rest of the volley that made a captain strike cannot sink their ship. A player's ship never strikes.
  Fires (three at most) burn hull, canvas and men for 15 s, each as strong against its ship as the ball that set it: 1.4
  hull a second times the shooter's level strength (a captain's) and what both ships' fittings made of the ball
  (`apply_burning`), so a fire keeps its worth as levels rise; a ball that does its target no harm, its ship four
  levels or more below, sets none. Bare poles leave 35% of a ship's way. Braced, a ship takes half the harm
  to hull and canvas, but its guns are silent and do not load. Unhurt for 15 s, with no hostile ship within 700 m that
  would take it (a friendly captain never would), its hands mend it to half of its hull and of the canvas its standing
  sails hold.
- **Its rig** (`rigging.rs`). Each sail's share of a ship's canvas is the pull it gives at its crest over the ship's
  whole canvas's (`sailing::helm::canvas`). A ball on the ship's canvas counts its canvas harm to the sail whose box it
  entered first; once a sail's harm passes its due (its share of the ship's whole canvas) it tears away (`SailLost`),
  and the ship's canvas holds no more than its standing sails' shares, so its drive loses that sail's share. A bare spar
  struck again, every sail of its mast gone, brings the mast down (`MastFell`), and balls pass where its sails stood.
  The ship's masts are where its square sails and gaffs stand, their fore edges taken from the bow aft, one mast while
  each lies within 2 m of the last; a staysail stands on its foremost mast: the Sloop has one, the Schooner two, the
  Brig two and the Frigate three.
- **What a tick tells** (`fight_events.rs`), beside the World Editor's events and each on the fight's tick it happened
  on: a ball's splash where it fell; a ball that struck a ship, where in its own frame and on its hull, a sail still set
  or its rig where that sail is gone; a sail torn away; a mast fallen; colours struck; a ship going down; a piece of
  what floats laid, and gathered; and players gone aboard a ship.
- **Chance** is one seeded stream (DFO's mulberry32), drawn in a fixed order, so a fight is the same on every machine.
- **The pace** of every ship in a fight, a player's or a captain's, is 1.8 times its pace at sea on its oars
  (`FIGHT_PACE`: half again, [[Ships Sail and Hit Half Again Harder in Sea Fights]], and a fifth on that,
  [[Ships Sail Faster, Turn Twice as Fast and Burst on Shift in Sea Fights]]) and twice that under sail (`FIGHT_SAIL`,
  [[The Helm Rows, Stops and Sets Half or Full Sail, and Sails Run Twice as Fast in Sea Fights]]),
  and it swings twice as fast and answers its helm twice as soon (`FIGHT_TURN`): with the usual breeze on its quarter
  the Sloop makes about 9.6 m/s at full sail, 4.8 at half sail and 3.6 rowing; with it on its beam it swings at about
  25 degrees a second at full sail, past the way its steerage is best at, 34 at half sail and 40 on its oars; and from
  slow its rudder takes hold twice as fast. A captain reckons its own pace and swing at a fight's (`pace`,
  `swing_rate`), and chooses half sail as it chooses any step, by the way it wants.
- **The burst** (`boost.rs`, [[Ships Sail Faster, Turn Twice as Fast and Burst on Shift in Sea Fights]]): a tap of Shift
  drives a player's ship's sails and oars half again for 4 s; once the burst is over it recharges for 12 s, so it may
  burst again 16 s after the tap. A tap while it bursts or recharges does nothing, nor does one on a ship going down
  (its burst is kept). Captains never burst. The fight's view carries each ship's burst, the share still to run and the
  share of its recharge done, which the ship's bar shows on the burst's ring, lit and draining as it runs, then swept
  dark as it recharges with its last seconds counted, the browser turning the shares to seconds by the burst's 4 s and
  12 s (`ships/shipAbilities.ts`; "How it looks", "The readout"). Sailing between ports has no burst: only a fight's
  helm has one, and a fleet room's fight has none.
- **The burst's look**
  ([[Other Ships Wear Their Players' Marks, the Sea Map Has No Fog, and New Players Ride a Bay That Bursts]],
  `ships/burstWake.ts`): as a ship's burst begins its bow heaves up a sheet of spray to either side (16 drops each) and
  a ring of foam spreads under its stern; while it runs, spray flies off both bows (14 drops each a second) and foam is
  laid astern (9 puffs a second, each spreading for some 3 s where it was laid), so a bursting ship draws a white road
  behind it; as it ends, a last low fall of spray at the bow and a wide ring of foam as it settles. Every ship's, read
  from the view's burst, none for one going down. Its puffs are the fight's own spray and foam (`Effects`), in its
  budget and drawn as theirs are.
- **Ship power** ([[Ship Power]]): a player's ship whose character the sea holds is fitted each tick (`fitting.rs`):
  its harm on each captain and each captain's on it by its level, Attack and Defense against the captain's level, and
  its trim from its modules and posted officers, among them its Gunner firing the broadside it does not lay, its
  Bosun keeping way its torn canvas costs it, and its Carpenter patching part of each ball's hull harm back; and its
  Atheric module's own work (`fight_exotics.rs`): a ball below the waterline holing twice as hard, a sinking reloading
  its guns, its hull mending, a last stand once a fight, way kept with torn canvas, way from each ball striking it, a
  ship struck in the rigging turning slower, and the ships near it sailing slower. A ship slowed is seen sailing
  slower, and a mend is seen in its hull, as a Carpenter's patching is.
- **The wind** a fight on the land worker sails in (the World Editor's and the story's) is the world's where each
  ship is, read each minute of world time; a fight a story plays is told its own instead, the weather drawn round it
  ([[Prologue]]), so a storm drawn is a storm sailed.

## The captain

They sail their rank's hull under the player's own helm, so their pace is their hull's by the player's law. They see
every ship they may fight (each player's, and each afloat captain's of another faction) and keep, for each, whether it
struck them lately and whether they spare it. DFO's captain commands a swing and a share of sail; here the swing is a
share of their rudder and the sail the rung whose way is nearest. Under the ladder's law the wind's eye costs them
0.55 of their way, so they never tack.

- **Whom they fight.** A captain is bold one time in four by their seed, an Elite and above always. A bold one takes on
  a ship they may fight within 750 m; a wary one only a hull nearly gone, or a ship they outgun 5 to 4 by DFO's
  fighting power (the time each takes to make the other strike, by each ship's whole rank: its hull and men, its guns'
  harm and reload). Struck by a ship, they are hostile to it for 5 minutes. Of the ships they would fight and do not
  spare, they take the nearest, the one they already fight reckoned a fifth nearer (as DFO ranks them), and run from
  the nearest that struck them within 320 m. What they remember of a chase, their mark's way and the side they
  presented is let go when they mark another ship.
- **Their course.** They bend round every hull about them that will pass within both their reaches (each half of half
  its box's beam and length) and 15 m, the bends of each summed, as DFO's traffic does. Far off, they steer to
  intercept, until the range is their reach and what their turning circle and their helm's ease close as they come
  round: so they are round to their broadside as the range comes to their reach, as a player who turns at it is, and
  rank, not the order of the turns, decides the fight. A ship running from them they run down astern, then sheer out to
  its beam; with their bow guns loaded they run it down for where those guns' ball would meet it, while that lies
  within their reach and past their dead zone (DFO's `chaserLead`). Otherwise they bring the side that costs least to
  bear on where their balls will meet him, laid abeam once they will be round within their reach, else bent off the beam
  to open or close their range of 50 m, and once presented keep station with sail. They bend round his hull and sound
  the land ahead, swinging off a foul course.
- **Their guns.** A battery loaded, in reach, near its way (a broadside within 30 degrees of its beam, the bow guns
  within 24 of the bow), bearing soon and whose lay would strike runs out: the tell. Their reach is reckoned centre to
  centre as a player's balls strike them: their guns' reach, their own half beam (or, for the bow guns, how far forward
  of their middle they stand) out to their mouths, and the mark's depth along the line of fire (half its length end-on,
  half its beam abeam); their lay strikes if it passes through the mark's middle or its near side. With the ship they
  fight within 20 degrees of dead astern and under 45 m, they roll a fire barrel over the stern as soon as one is ready,
  with no tell. It fires no sooner than 1.3 s on, within their gunners' window, long or short by the gunners' want of
  skill. Their gunners lead the mark by its way as they last saw it (smoothed over a second, so a mark that comes about
  is led where it was going), and each volley they misjudge as its side runs out
  ([[Ships Show Their People, and Captains' Gunners Misjudge]]): where the mark stands across their line as they fire
  (up to 80 m at the mark), its speed (up to 80%) and course (up to 40°) as they lead it, and their elevation (up to
  3°), each at their whole want of skill and a Major's rank, scaled by both, and most often small (the mean of two
  draws). The volley flies wide by what they misjudge across the mark, as the ship swings under them, but never more
  than the 13° off its beam it ever fires within (`BEAR_DEG`; the bow guns 11° off the bow), so the broadside stays
  square
  ([[DFO's Ship Aim and Guns in All Four Directions Come Over, the Helm Lesson Is Overhauled, and Fights Begin Close]]).
  Against a Sloop at half sail, sailing on or weaving, a Minor's balls strike its hull 22 to 30 times in a hundred (2.3
  to 4.5 hull hits a minute), a Major's 32 to 34 (3.4 to 5.9), an Elite's and a Miniboss's 35 to 39 (6.6 to 13.9), a
  Boss's 38 to 46 (22 to 23 a minute) (`captain_gunnery`, six fights of 4 minutes a rank). Their misjudged elevation
  never passes what their carriage depresses or raises to. One run out too long unfired, or that loses its mark, is run
  in.
- **When they break off.** A captain runs below their rank's share of their hull (a Major's 30%); a wary one runs from a
  ship that outguns them. A chase in which they neither fire nor, out of their fighting range (1.8 times the range
  they keep), close by a tenth in 150 s is given up (a volley of their bow guns, fired as they run a ship down, does
  not keep it on), and its quarry spared for 5 minutes, till it strikes them: so a
  ship that sails away gets clear, by its way or by keeping its stern to them, unless they run it down and fire a
  broadside. A
  quarry that struck them in the last 5 minutes is never given up, the 150 s counted from when its blow is let go: one
  that strikes and runs is chased at least 7 and a half minutes after its last blow. A Sloop sailing away under full
  sail from an Elite, which runs it down at 1.1 times its way, comes through afloat and is clear of the fight within
  20 minutes (`fight_ending_tests`, one wind); a Miniboss or a Boss, at 1.2 or 1.3 times, did not give it up within
  20 minutes in the same chase run by hand. A lone Sloop that stands and fights a Boss under
  full sail is sunk in 11 fights of 12 standing off and in all 12 closing to 150 m (`measure_fights_by_rank`, the
  world's hostile waters, twelve fights a row). They leave the fight when they have
  sunk, or, not fighting, lie past 1.9 km from every ship they may fight (each player's, and each afloat captain's of
  another faction), or, engaged by no captain, have lain out of all their guns' reach for 150 s, as long as they give
  a chase: so a wary ship a player chased into a fight it will not take breaks off, and the fight ends for both. The
  editor's fight ends when its one captain leaves.

## Ranks and factions

Every captain sails for a faction at a rank ([[Enemies Come in Five Ranks, After Destiny]],
[[Enemy Factions Start With the Grey Tithe]], [[Enemies]]): they are named for their faction and their hull, on their
plate and in the panel: the Tithe Sloop, Schooner, Brig or Frigate; a friendly ship fighting for the players the
Merchant Sloop, Schooner, Brig or Frigate. A friendly ship is a Major, always bold, in the hull the traffic gives it
(`Fight::enlist_in`, `Commission::build_in`); every other captain's rank picks their hull ([[Hulls]]): a Minor and a
Major sail the Sloop, an Elite the Schooner, a Miniboss the Brig and a Boss the Frigate. Their rank scales them, a Major
at the numbers of the rest of this note:

| Rank | Hull and men | Way | Gun damage | Reload | Aim error | Temper | Runs | Strikes |
|---|---|---|---|---|---|---|---|---|
| Minor | ×0.6 | ×0.9 | ×0.9 | ×1.2 | ×1.3 | by their seed | under 30% | at 25% |
| Major | ×1 | ×1 | ×1 | ×1 | ×1 | by their seed | under 30% | at 25% |
| Elite | ×1.8 | ×1.1 | ×1.1 | ×0.9 | ×0.8 | always bold | under 30% | at 20% |
| Miniboss | ×3 | ×1.2 | ×1.2 | ×0.8 | ×0.7 | always bold | under 15% | at 10% |
| Boss | ×5 | ×1.3 | ×1.3 | ×0.7 | ×0.6 | always bold | never | at 5% |

Their level raises them as a foe's raises it on land
([[A Ship's Level Raises Its Strength, and the Tiers Reach the Sea]], [[Foes]]): their hull, their men and their guns'
harm are the table's times the land's `foe_health_times` at their level, 1.07 a level (×1.31 at level 4, ×6.2 at level
27, `Hostile::strength`, `Captain::raised`); a ship of level 0, as the editor stands one, is the table's. A wary ship
sizes a Sloop up at its raised strength. Their way, reload, aim and when they run and strike stay their rank's.

Their men are as many as their hull makes them (6 to 94, whole men), so hull and men give out in the same proportion at
every rank: a hull hit takes a man or two, and their men give out at about four fifths of their hull, as a Major's do.
Their way pulls their canvas and their oars alike, so a higher rank runs down a lower one, and a Boss outlasts a Minor;
two of one rank keep pace. Aim error scales their lay's long and short, their gunners' misjudgement and their volley's
scatter. A captain sees every player's ship and every afloat, unstruck ship of another faction, and chooses, engages and
breaks off with them as with a player's; they never fight their own faction, and a struck ship is nobody's enemy. Any
foe's hit provokes them. Over each captain's ship in a fight stands their plate, as a foe's ([[Interface]]): their
faction's emblem, and their name, with an Elite's or a Miniboss's mark, above a bar of their hull, red, orange or yellow
by rank, their losses read as a foe's; no plate covers another. A Boss's stands across the top of the screen with their
faction's name. Out of a fight, each other player's ship wears the plate that player wears on land ([[Interface]],
"Players").

For a captain, a hull changes the ship's size, its boxes, its sails, its handling, its stem and how many guns it
carries, never its strength: the table above is the whole of it. A player's ship has its hull's class's numbers
instead ([[Shipyard]], "Each hull's numbers"). A bigger box is struck more often, so its canvas and men are its class's
times its rank's times its exposure: the fight's hit share on its box over the Sloop's, from the Sloop's guns at the
duel's 110 m by a captain's gunners (the Schooner 1.44, the Brig 1.65, the Frigate 1.88). Its hull points take it too,
less for a taller hull's hits holing it less often (the Schooner 1.39, the Brig 1.58, the Frigate 1.79), so the same
fire takes as long to make any hull of one rank strike. Its canvas drives it no harder than the Sloop's, so its rank's
way alone sets its speed ([[Sailing]], "The other hulls").
A side's broadside weighs the Sloop's times its rank's gun damage, spread evenly over that side's guns (the Schooner's
five, the Brig's seven, the Frigate's ten across its two gun decks): each ball is the Sloop's, rounded as the Sloop's,
and the ship it strikes takes its share of it, three over the guns a side, carrying the parts of a point or a man until
they make one; its chance to set that ship alight is that share of the Sloop's ball's. So every broadside of one rank
takes as much hull, canvas, men and fire from a ship, whatever hull fires it. Each gun reloads and scatters as the
Sloop's. Its balls fly from its own mouths, a ball meets its own hull's and sails' boxes, and it rams, is rammed and is
kept apart by its own hull's box. A captain sizing up a ship reckons their hit share against that ship's hull.

## Night sight

By night a ship is seen as far as its lanterns show it ([[Ships' Lanterns Come Over From DFO]], [[Sailing]],
"Lanterns at night"). By day a captain sees a ship, and a player sights a clash, from 750 m; by night a lit ship only to
650 m and a dark one only to 220 m, never farther than by day (`night_sight`). A Tithe ship runs dark, and a friendly
one once it flees. Night is when the daylight is 0.375 or less, as the lamps are half up through the dusk ([[Sky]]).

- **The captains' lookouts.** Each room tells its fights the daylight where they lie (`light_fight`), and a captain
  sees a ship as it shows; the one it fights it keeps on to 1.35 times that.
- **The player's.** The page asks the same rule, compiled to WebAssembly, of the sky where the eye is
  (`SkyLaw.nightSight`): by night the compass marks a ship, the sea marks a hostile ship and the voyage names one, a
  chase picks one, and the held map marks another player's ship, only within that sight of the player's ship; by day
  each as far as ever.
- **The sea's.** It holds as a ship is sighted at sea
  ([[Night Sight Reaches Every Sighting at Sea, Stern Windows Burn, and Fight Effects Improve]]): a player joins a
  clash of a Tithe ship and a merchant within the sight each ship shows (`clash::sighted`); and a hostile ship at sea
  comes for a player, whose ship always shows its lanterns, only within a lit ship's sight (`come_for`), each read under
  the daylight where it lies.

## How a fight ends

What floats, boarding and washing up: [[Sinking and Boarding]].

## Ramming

DFO's law of the ram. A player's stem, 1 m above its ship's waterline at its bow, strikes the hull of a ship of another
flag it comes within 1.2 m of, at the face it stands farthest outside of: that ship's side, or its bow or stern. It rams
when the rammer's way along its keel, at the most over the last 0.6 s, closes on that face at 1.6 m/s or more.

- **The blow** is half again DFO's 0.15 of the lesser of the two whole hulls (`FIGHT_HARM`), times the closing way
  over 8 m/s (never more than whole), and 0.4 of that into the bow or stern. It never takes the struck hull under a
  quarter, where that ship strikes: a ram brings a ship to strike and no further. It takes a man for every 40 points it
  deals, over its men's toughness, by a roll drawn from the fight's stream.
- **The recoil**: the rammer takes 0.6 of the blow back (half that braced), and a ram is only as hard as the rammer can
  pay for within its own room over its line, one point short of it, so its own ram never makes it strike and a hull at
  its line rams nothing. A ship going down rams nothing.
- **One ram a tick** for each player, none on the same ship again within 3 s, and the rammer's remembered way is spent
  on it. A ram provokes the captain struck. Captains do not ram.
- **Hulls kept apart.** Two hulls whose boxes overlap on the flat are each pushed out half the overlap, and each loses
  the share of its way that drove squarely into it. A hull that half would ground, as the ground refuses a ship's own
  move, stays where it is, losing that way all the same, and the other takes the whole push where that leaves it
  afloat, so no ship is pressed onto a coast it could not then sail off. DFO kept the player's own boat apart by Come
  Sail Away's sweep; here every ship is pushed alike, so the room can do it.

For the owner's Sloop and the Tithe Sloop, a ram at 8 m/s into its side deals 36 and costs the rammer 22; six from
whole bring the Tithe Sloop to strike.

## In the World Editor

The editor sails the Sloop, or the hull its address names (`?hull=schooner`, `brig` or `frigate`), as that hull's
rules and drawing. While sailing, `F` calls a Grey Tithe captain, a Major in their Sloop, onto the ring 650 to 1000 m
round the ship, where the water floats it, heading across its waters on a slant, brought in to 250 m ("Close
in"); `F` again sends the captain off. The
fight then steps the ship in its helm's place. Holding the right mouse aims as the game's fight does ("The aim, as
DFO's"): the eye eases out to the battery the look bears on, and a drag turns the look, laying that battery where the
view's middle meets the water, or on the point of the captain's ship it meets. Letting go fires that battery; a left
click holds fire, the wheel changes shot, `C` braces, and `Shift` bursts.

The captain's ship is drawn in their hull and their faction's colours ([[Sailing]], "Its look"), and the water cuts its
footprint as it does the player's. The balls are small lit spheres, the lay is drawn over the water as the game's fight
draws it, and the fight looks as "How it looks" says. The player's own hull, canvas, crew and guns are the readout's
plate and ship's bar, beside the card and the tally, as at sea ("How it looks", "The readout"). The panel shows a line
for each captain within 400 m (nearest first, their mode in plain words: closing, cruising, running, struck, going
down), DFO's messages naming each ship by its own name, and "Broadside from the Tithe Brig: C to brace." for the nearest
captain whose guns stand run out. A captain is sighted in the voyage's one sentence: "A Tithe Sloop sighted, 1.0 km
off.". Each arc of the lay starts where its ball leaves, a ripple after the gun before it and carried on by the Sloop's
way, and runs only to where that ball stops. The panel reads "Laying the ... guns: on target." only when an unscattered
ball strikes the captain's ship and that side can fire.

## How it looks

Only the look of it: the rules say what happened, in the fight's events and its view, and `FightFeel` turns each into
puffs (`Effects`, after DFO's `navalEffects.js`), harm kept on the ship it struck (`ShipHarm`, on its rig), flotsam,
sounds and, on the player's own ship, jars of the eye. Smoke, spray and foam are soft round puffs blended over what
is behind them, lit by the sky and the lamps near (a night fight's smoke is dark but where the guns flash), smoke
swelling as it thins and carried by a 4 m/s wind; flash, flame, embers and glints are light added unlit; splinters,
shreds and planks are solid and lit. The puffs are drawn after the water, far to near, hidden
where the scene stands nearer (`puffView.ts`), at most 2,048 a frame, the nearest kept, and fading softly to nothing
over the last 2.5 to 0.3 m to the eye (`nearFade.ts`), as the fires' smoke does; their floats are written each frame
into arrays the view keeps (`PuffScratch`), so laying them makes nothing new. Each glow gives its stepped halo through
the light layer, as the land's bright things do. DFO's lights round a flash (26 m for 0.12 s), a magazine's blast
(52 m for 0.6 s) and a burning ship (16 m, three at most, flickering from 0.6 of its full to its full with the
lamps' `flicker`, seeded by its ship) are the effects' `light` marks, cast as the sky's lamps for as long as each
lasts, steady as lamps, their marks' brightness moving them (`FightLamps`, taken up with the ships' lanterns a frame
later, and by the story's fight on its own; [[Sky]], "Lamps at sea";
[[Night Sight Reaches Every Sighting at Sea, Stern Windows Burn, and Fight Effects Improve]]): they light the hulls,
the sea round them and the people on deck, lit as the daylight fades as every lamp is, and are never drawn as puffs,
whose halo of their whole reach would band the sky and sea
([[Every Light Is Redesigned and Animated, and Each Casts Light]]). Among the sixteen they, the ships' lanterns and
the city's lamps take their places by nearness to the eye, counting their reach, so a broadside beside the eye
outshines the lanterns farther off. At most 900 puffs
live at once; past that, spray, foam and glints go first, then splinters, shreds and embers, then flashes and planks,
and smoke last.
The view's own numbers stand in where no event says more: a ship's canvas's share left holes its sails, a ship `struck`
lowers its colours (one at sea that may be boarded only once they are cut, "Struck" below) and one `sinking` goes down.

The room's own events (`SailLost`, `MastFell`, `Struck`, `Sinking`, `Flotsam`, `Gathered`, `Boarding`) reach the feel
by their own names through one mapping (`feelOf`, `rules/feelEvents.ts`, which every layer may read), on every fight
path: the sea room's view, the fleet room's snapshot (whose events carry the sea's kinds after its own, 12 to 19) and
the World Editor's fight. A ball's `Splash` and `Hit` come with its shot's own events, the hit carrying where on the
ship it struck in its frame and the part. Each ship's harm is kept by the number the events name it by: at sea the
player is 0, the first captain 1, and each other captain's number comes with them in the view, so one leaving the fight
never moves another's holes onto their ship. A captain is hostile to the player in the view when it is not of the
players' side, whichever ship it marks now: a Tithe ship fighting a friendly one is the player's foe for the compass,
the music, the broadside warning and the card, and a friendly ship never is. The first captain keeps its place in the
view once it has left the fight, but no longer as hostile to the player, so the task does not count it among the ships
left to beat.

- **A gun fired** (`muzzle`): a bloom at its mouth for 0.11 s and a tongue of fire along the shot, its light, and
  eight puffs of powder smoke that roll out down the shot, slow to the wind and hang as a bank down the ship's side 9 to
  14 s, swelling to 6 to 10 m across as they thin; a gun of the player's own ship jars the eye (1.1). Grapeshot's smoke
  rolls out wider and lower, four puffs more; heated shot's mouth flashes red besides.
- **A ball in flight** is drawn by its load, as DFO's are (`shotPictures.ts`, after its `navalRender.js`
  `ballPictures`), twice its own size so it is seen and laid across the line from it to the eye: round shot one iron
  ball; grapeshot five small balls in a ring about its line, opening from 0.08 m off it to 0.45 m over its first
  1.2 s as the bag splits; chain shot two half-balls 0.45 m either side of three links, tumbling twelve radians a second
  from a turn its own launch sets, so every machine draws it alike; heated shot a red-hot ball in an orange glow, three
  fading glows trailing it 0.7 m apart back along its way. Every fight path carries each ball's load and its own size
  (grape's and chain's wider reach is how near they strike, never how large they are drawn). Each leaves a faint grey
  trail, a puff every 0.04 s that lasts half a second, carried off on the wind as the guns' smoke is.
  A ball coming within 8 m of the player's hull whistles once where it passed; one of the player's going out never does.
- **A ball in the water** (`Splash`): a column of spray thrown up and falling back, a spout of a few drops nearly
  straight up over it (10 m/s, a heavy ball's 14), and a ring of foam spreading flat on the water for 2.4 s (a heavy
  ball's larger, 3.2 s); a push on the water's ripples ([[Water]], "In the water"). A fall within 6 m of the player's
  hull throws a sheet of its water over the rail toward the deck and rocks the eye, the more the nearer (0.7 at the
  ship's side). Grapeshot lands instead as six small spouts within 3 m of where it fell, each a few drops and a little
  ring of foam, with no column, its push on the ripples spread over them; heated shot hisses up in a puff of steam
  besides.
- **A hit** (`Hit`, its point in the struck ship's frame and the part struck; until the rules send them, the world point
  turned into its frame and the zone): on its hull, ten splinters, most of its side's paint, thrown out and falling to
  the water, a puff of smoke and a small flash, and a ragged hole, a dark middle in a rim of splintered raw timber that
  reads on any paint, stays there for the fight; a hole below its waterline also leaves two planks afloat for some 18 s.
  On a sail (a rig hit within 1.5 m of a cell of canvas), that cell is shot through for good, with nine pale scraps
  fluttering down; elsewhere in its rig, a burst of splinters at the spar. A ram's stem throws its splinters but leaves
  no hole. A ball striking the player's own ship jars the eye (1.6, a hole 2.5) and tells the side it came from.
  Grapeshot peppers a hull instead of splintering it: sixteen small splinters across some 3 m and a thin puff of smoke,
  its hole as any ball's. Heated shot throws ten embers from a hull it strikes, and in the rig an ember rising where it
  passed and, as often as not, a gout of dark smoke. Chain shot through canvas tears twice the scraps and cracks the
  spar as well.
- **Torn sails**: a ship's sails' holes grow with its canvas's harm ([[Sailing]], "Its sails"). A sail torn away
  (`SailLost`) rips from its yard, head first, falls to leeward over the ship's side onto the water, and floats there
  40 s as the ship sails on from it before it sinks. A fallen mast (`MastFell`) leans over the ship's leeward side with
  its yards and sails, slowly then fast, for 3 s until its head is in the water, then drifts astern and is gone after
  40 s.
- **Fire**: unlit flames, embers rising and gouts of dark smoke up from the ship's deck, along a third of its length,
  for each fire the view gives it.
- **Run out**: a captain's battery running out glints at four ports along each side run out, about thirty flickers a
  second, while their guns stand out.
- **Battered**: under three fifths of its hull, the player's ship smokes grey along its deck, more as it is hurt.
- **Its people** (`seaCombat.ts` `ships`, `ships/shipCrew.ts`): each captain's ship carries its captain at its wheel
  and its hands about its deck ([[Game]], "At sea"), as many of its hull's hands as its men left of its whole, one at
  least while any are. Struck, its hands stay and its captain steps off the wheel, about a metre to port and a little
  forward on the wheel's own level, looking out the way they stepped (on a ship that may be boarded no captain is seen,
  below to meet its boarders, `ShipCrew.below`); going down or gone, no one is seen aboard. While
  a side stands run out, half the hands seen (rounded up) walk to that side's guns on the deck they walk, one a gun
  fore to aft, and stand there facing out; run in, they walk on. The ship whose deck the player stands on shows none:
  its crew there is the fight on foot's.
- **Struck** (`Struck`): the ship's flag comes down its mast in 4 s to a metre over its foot and is gone. At sea a
  Grey Tithe ship's flag, in any fight but the lesson's (whose hulk is never boarded), stays up while it lies struck,
  and comes down so once the player's view names it cut (`SeaRoom.coloursFly`, `FeelShip.coloursFly`); its captain is
  not seen at or beside its wheel then, being below to meet its boarders (`ShipCrew.below`).
- **Sinking** (`Sinking`): over 20 s the ship is drawn in the pose the rules send (their `founder`: it lists up to 32
  degrees to the side its seed says, trims 20 degrees by one end, settles slowly and then plunges), the page adding
  none of its own; from halfway down until 8 s after, rings of foam and the air boiling up in drops fill the water over
  its length. A ship going down afire blows its magazine at 55% of the time, 1.5 to 4.5 s in, decided by its own
  number and the room's tick it began going down, so everyone in the fight sees the same: a fireball, a column of
  smoke, splinters and a big splash, jarring the eye 2.4 at its side and less to none at 160 m. Its flotsam (`Flotsam`:
  crates, barrels and a chest, which the rules lay) rides the swell the water draws where it lies (bobbing 0.12 m every
  4 s where the page draws none), drawn at the size the view draws ships and lit and shadowed as the land is, each
  under a gold mark 2.5 m over it that stands as large on the screen at any distance (some ten pixels across at the
  fight's camera), until gathered (`Gathered`: a ring of gold glints rises from it and a little water is thrown up)
  or the fight is over.
- **Sounds**: each plays the game's own recording where it has one, over DFO's sea distances (full within the first,
  gone past the second, metres): a gun fired `ship.cannon` (30, 2400), heard past 260 m as the far roll
  `ship.cannon-far` (70, 3000) crossfaded over 60 m either side and played once a ship's volley, so two ships firing
  together far off are both heard; a ball striking a ship
  `ship.hit` (16, 1000); a magazine `ship.blast` (26, 1800); a boarding's grapnels `ship.grapple` (6, 240); a captain
  running out `ship.runout` (24, 900); a side of the player's come ready `ship.ready` (10, 80); a ship going down
  `ship.sinking` (18, 420); a ball going by the player's ship `ship.whistle` (8, 90); a ball in the water `shot.splash`
  (12, 600). Each `ship.` cue plays the owner's Freesound pick
  ([[Every Sound Comes From Freesound, and the Music Rests Between Pieces]]), the sinking the sea's break-up; each is
  silent until its recording has come. All are heard from the player's head however far the camera stands
  ([[Both Views Hear Alike, the Fights Are Louder and the Rain Repeats Less]]): on their own ship, or where they stand
  on a captain's deck they boarded, whose fight on foot is heard there too, placed by where that ship lies. They are
  the fight's only sounds, the open sea's room playing none of its own, and the prologue's are three times as loud
  ([[The Sea Fight Is Heard Once, in Its Ships' Sounds]]).
- **The eye's jars** (`shake.ts`): each swells over 0.3 s and dies away over 0.5 s, moving the eye up to 0.15 m and
  turning it up to a degree a unit of jar, the jars at once added together.
- **The readout** of a sea fight is the HUD's ([[Interface]], "The sea fight's readout"): the Sloop's plate, its
  abilities, the card, the tally and the broadside warning.
- **From above**: at the raised view, where the ships are drawn larger ([[Overworld]]), every puff, ball, hole and
  piece of flotsam is drawn as many times larger about the point it came from, as the wakes are, so the fight reads
  from there; close in, all are their true size. The sea's splashes push its ripples as wide.

## At sea

The sea room ([[Server]]) sails hostile ships among the players' on the [[Overworld]]: DFO's director, trimmed to
the Grey Tithe's ships alone ([[Pirates Are Replaced by the Grey Tithe]]). A ship lying parked while its player is
ashore ([[Server]], "Parked ships") is out of play: no hostile ship sights, chases or meets it.

- **The Harbourmaster's hulk** (`sea_lessons.rs`): the struck Tithe Sloop laid 100 m off a captain's beam once the
  opening's gunnery lesson is their last step, fought alone ([[Quests]], "The lessons").

- **Who comes.** Each player at sea rolls half a minute after reaching the water and then every 30 to 70 s
  ([[Hostile Ships and Islands Show on the Sea Map, Travel Goes Anywhere at Sea, and Home Waters End 10 km Out]]); a
  roll that falls due while they fight comes as the fight ends. A travel, in the ship's own water or to another, leaves
  the roll's clock where it stood, so travelling on meets as many ships as sailing
  ([[Friendly Ships Fly the Three Houses' Colours, and Travel Keeps the Hostile Clock]]). While fewer than three hostile
  ships sail within their sight of them, a roll brings a hostile ship by the band of the water the player is in, so
  their water sets how many come (`hostile_chance`): 0.18 in the first island's band (1 to 4), rising evenly by 0.0225 a
  band to 0.36 in the last (26 to 30); a water with no band rolls as the first. (DFO's open sea brought one 0.24 of the
  time in every water.) The water at the player's ship decides who comes ([[The Waters Come From the Islands]],
  [[World Map]], "Waters"): none in Overlook's home waters, within 10 km of its coast (the roll is spent), a Tithe ship
  in every other, the Lantern Sea past them and the Lattice's waters too
  ([[The Ruined Cities' Waters Are the Lattice's, and Their Ruins Are Overtaken]]). Its rank comes by the lowest level
  of its water's band:

  | Band starts at | Minor | Major | Elite | Miniboss |
  |---|---|---|---|---|
  | 1 (and none) | 0.50 | 0.40 | 0.10 | 0 |
  | 4 | 0.34 | 0.44 | 0.22 | 0 |
  | 7 | 0.30 | 0.47 | 0.23 | 0 |
  | 10 | 0.27 | 0.49 | 0.24 | 0 |
  | 13 | 0.25 | 0.45 | 0.25 | 0.05 |
  | 16 | 0.20 | 0.45 | 0.27 | 0.08 |
  | 19 | 0.15 | 0.45 | 0.30 | 0.10 |
  | 22 | 0.13 | 0.43 | 0.32 | 0.12 |
  | 26 | 0.10 | 0.40 | 0.35 | 0.15 |

  A row for each island's band, each rank moving one way from band to band (Minors fewer, Elites and Minibosses
  more); the rows at 16 and 22 lie evenly between those beside them, and those at 4, 7 and 10 send few enough Minors
  and enough Elites that an hour at sea keeps within the band from level 5
  ([[The Sea and the Abyss Run Again Are Retuned Into the Band]], [[Activities]], "The band").

  No Boss comes by a roll: the Boss Frigate sails only at the Grey Tithe's sea strike, which is not built. Its level is
  drawn evenly from the band, as a garrison foe's is, and raised by the sea's tier as a foe's on land: two levels in an
  Elite sea, three in an Abyss one (`Difficulty::raise`), the ranks that come the same. A host sets a sea's tier as its
  sets a node's room's (`Sea::set_difficulty`, the door's `room_difficulty`); the server opens one sea, at Normal,
  whatever tier a voyage sets out at.
  Its level raises its strength
  in a fight (above, "Ranks and factions"). Its faction and rank are drawn as it comes and kept on it
  (`sighting.rs`). The rolls wait real seconds, and
  are drawn from a seed the sea takes as it opens (the server's from the runtime's random numbers, the game's worker's
  from its own), so each sea sends its ships in an order of its own, as DFO draws its rolls.
- **Sight.** A ship is sighted from `max(5 000 m, 30 s × (12 + 2.4) m/s × pace)` of a player, their voyage's pace (at
  rest counted as 1): 5 km at the helm, 8.6 km at ×20, 25.9 km at ×60, 43.2 km at ×100 and 86.4 km at ×200, so one
  met head-on stays in sight half a minute and more. Each keeps the largest sight it has been given, from the pace of
  the player nearest it, and goes once no player past home waters is within 1.1 times it.
- **Where.** Between 0.9 and 1 of `max(1 000 m, 30 s × (12 + 2.4) m/s × pace)` out from the player (`come_out_for`):
  1 km at the helm and at rest, 2.2 km at ×5 and its sight from ×12 on
  ([[Hostile Ships Come Out 1 km Off at the Helm, and Go Only Far Off]]); within 60 degrees of their heading while under
  way and anywhere at rest; a bold ship, under way above ×10, within its meeting cone off their course shrunk to 0.8 of
  it (`meeting_arc`), no nearer than 450 m to any player, where open water lies between and out of home waters. Of the
  ten tries that fit, it takes the one nearest a friendly lane (a leg of a route between the port cities,
  `world::traffic`) within 50 km, heading along it the way nearer its slant toward the player; with no lane that near,
  the one nearest a coast, heading across the player's waters on a slant. A hostile ship sails at the Sloop's 2.4 m/s
  times its rank's way (Minor 0.9, Major 1, Elite 1.1, Miniboss 1.2). Blocked by land or the edge of home waters, which
  no hostile ship enters (one a clash left inside them takes only steps away from their coast, so it sails out), it
  takes the open heading nearest its last, a twenty-fourth of a turn at a time either way, so it follows the coast
  round; with none open it goes about. Its temper is its seed's: an Elite and a Miniboss are always bold, any other one
  in four.
- **Home waters end a fight.** Every captain afloat and unstruck in a fight whose players all lie inside home waters
  breaks off and leaves it, as one out of reach does
  ([[Home Waters Shelter Fully, Islands Keep Clear of the Lanes, and Travel Fades Out and In]]).
- **Coming for the player.** A bold ship that has sighted a player who is not fighting (by night only within a lit
  ship's sight, "Night sight") and not in home waters comes for them (`come_for`; home waters shelter a player whole,
  [[Home Waters Shelter Fully, Islands Keep Clear of the Lanes, and Travel Fades Out and In]]): it steers to intercept,
  heading to where their ship will be when it can reach it at its way on that player's clock (lead pursuit; straight at
  them where it cannot reach them, as when they sail away faster), turning at most at a Sloop's helm rate, 10 degrees a
  second of its clock. It keeps after the one it came for while they stay in its sight and out of a fight, until it
  meets them (750 m) or loses them. A wary ship keeps its own course: the player may chase it, evade it or let it pass,
  though never through it ("Sailed into"). On the voyage's clock a hostile ship sails at a fifth of the player's ship's
  way (a Major; 0.18 to 0.24 by rank), so it can meet a ship holding its course only from within the cone sin(angle) <=
  its way / 12 m/s off it (11.5 degrees for a Major); lead pursuit cannot widen it. So a bold ship comes there (above,
  "Where"), and a player who holds their course meets it, one who turns away evades it, until it loses them. The
  voyage's hold keeps its own law as it comes near along the way.
- **The chase.** A player who chases a ship (the page tells the room whom, `Sea::chase`) and comes within 750 m of it
  begins the fight with it whatever its temper (outside home waters), as a bold ship that meets a player does; a wary
  one runs as captains run. The room lets go of the chase once it has left the sea. A click on a hostile ship's hull or
  rig, sighted or not (by night a dark one drawn past its sight,
  [[The Sea Fight's Camera Keeps Its Zoom, and a Hostile Ship Seen by Night Is One to Click]]), its boxes as the view
  draws it (four times its size from the raised view), chases it as a click on its mark does, where nothing nearer
  stands under the click (`hostileUnder`): close to, its mark stands high over its masthead.
- **Sailed into.** Any hostile ship a player's ship comes within 60 m of (`BUMP_M`, their hulls all but touching)
  meets them, whatever its temper, by day or night, outside home waters and out of a fight, so no ship is sailed
  through another
  ([[A Held Aim Swings Between the Sides, the Oversea View Keeps Its Height, and No Ship Is Sailed Through]]). Within
  a hostile's sight the voyage sails at ×5 at most ("The voyage held"), a metre a tick, so none passes through it
  between two ticks.
- **Its clock.** As DFO's sea keeps the world's time, a hostile ship sails on the clock of the player nearest it past
  home waters, who keeps it at sea (a player inside them sets neither its clock nor its sight): their
  voyage's pace as it is held (144 m/s at ×60), the world's own while they lie at rest, and real time where another
  player sails within 1.2 km of that one, a shared sea.
- **The voyage held.** As DFO holds a fast journey, a voyage eases down as a hostile ship comes near along its way: its
  pace is capped so the player takes 0.6 s of real time or more to reach its sight (750 m), closing at their ship's 12
  m/s and the fastest rank's 2.88, down DFO's ladder by fives, never under ×5. The player's way is judged along every
  leg of their course they would sail through that tick at their own pace, so no turn of a course slips past it. Within
  700 m of a hostile ship that would engage this player (bold, chased by them, one `wary_takes` would fall on their
  ship, or one in a clash, which a player in sight joins), it is held to ×1, the world's own time (`threat.rs`,
  `holds`); a wary ship that will not engage caps the pace by the ladder alone. A ship in Overlook's home waters is
  neither held nor slowed by any hostile ship, as none meets it there. The room sails
  each ship at that pace and sends it as the ship's pace; the page sails its own at the room's pace, drawn to where the
  room has it, and the voyage's line says it is held.
- **A Tithe ship attacks a friendly ship** (`friendlies.rs`, `clash.rs`). A bold Tithe ship within 750 m of a friendly
  ship of the traffic under way (not lying at its berth, its id not taken), or of one sailing on off its route,
  attacks the nearest: both leave the sea and fight there with no player, on the fight of many ships, which the room
  steps each tick. The friendly ship fights for the players: the players' faction at Major, in the hull the traffic
  gives it, at the Tithe ship's level and sight. Its traffic id is taken until its voyage would have ended (the rest of
  its way at 60 m/s, and its 600 s at its berth), so the page draws it once. Each ship stays where the fight has
  it, and the snapshot shows it there, the friendly one among the friendly ships. The fight lasts while either fights
  on; then one who struck, sank or runs leaves the sea, a Tithe ship that won sails on as hostile ships do, and a
  friendly ship afloat (at once, one that strikes) sails on for its route's far port at the traffic's 5 m/s by what
  is left of its route (back to its leg first, then corner by corner), round any coast in its way, home waters or not,
  kept while a player is within 1.1 times its sight and gone at its port or once none is. Two that parted meet again
  only once they have been 750 m apart. None meets a friendly ship lying in Overlook's home waters, which hold no
  hostile ship. A fight with no ship a player past home waters keeps at sea leaves the sea, as a ship does. Two Tithe
  ships never meet. Its ships sail at a fight's pace: one running away at full sail makes 9.6 m/s in the usual breeze
  and up to 19.2 in the strongest, past the 12 m/s at most a player's ship near it is held to (×1), so in a strong wind
  a player may not come up with it.
- **Joining.** A player not fighting, and not in Overlook's home waters, who comes within 750 m of any ship of such a
  fight (by night as far as its lanterns show it, "Night sight"), or of a fight with players in it, joins it: their
  ship heaves to and is put into it with the hurts it keeps, brought in close ("Close in"), beside the friendly ship,
  and its captains choose whom to fight by their own law, the one each fights reckoned nearer ("Many in a fight"). It is
  won once every Tithe ship is beaten: each pays as a Tithe ship beaten, nothing is paid or lost for the friendly ship
  (`SeaFight::friends`), and one sunk lays nothing that floats. Afloat as the fight ends, it sails on for its port.
- **The meeting.** A bold ship within 750 m of a player who is not fighting, and not in Overlook's home waters, meets
  them: it leaves the sea and the fight begins with it under sail, brought in close ("Close in"), and the player's ship
  hove to (`Fight::meet`). The room steps it each tick by the players' orders on the fight of many ships (a press, the
  fire, a load, a climb or a burst, is kept until a step uses it, however many orders come in the tick), so the Sloop's
  stem may ram the captain's, on waters made from the coasts (open sea, the swell on it, dry land on them), until every
  captain has sunk or gone; its last view is shown once, in the next snapshot however many ticks the room caught up
  before it (`Fights::sent`), and the players sail on from where it left them, keeping their
  hurts.
- **In the game** the view pans down over 1.5 s from the raised sea to their ship, every ship easing on the way from
  the size the sea draws it to its true size as on the sea's other views near the Sloop ([[Game]], "At sea"); the fight
  is the World Editor's (its look and lay, effects and panel), its controls A and D, W and S, the right button to aim
  and let go to fire, a left click to hold fire, the wheel for the load while aiming and the camera's zoom otherwise, C
  to brace, and Shift to burst; the sea's own wait for its end, and the ship's console is hidden. Where the editor's
  panel lists its lines, the game's HUD shows the fight's readout, its task in the tracker and DFO's messages as notices
  ([[Interface]]). Every captain in it is drawn with their name over a bar of their hull, their plate as far over their
  highest sail as the Sloop's stands over its own (`plateOverM`). Then the view pans back up. Hostile ships at sea
  are drawn as the Overworld's ships are, each in its hull and its faction's colours with its footprint on the water,
  those fighting each other where the room has them. A ship that comes into view is drawn under the sails it sails by,
  already set (`seaShips.ts`).
- **The sea's minute.** The sea holds the Unix minute its host sets (`Sea::minute`, through `set_minute` as a room on
  land takes it). The bounties count the captains' ships sunk or taken in the sea room itself, on the sea's day
  ([[Activities]], "Bounties").
- **Its weather.** Each fight at sea, and each fight among captains alone (`clash.rs`), takes the swell and the wind
  where and when it began (`sea_weather.rs`, sheltered by the coasts and calm by the port cities' roadsteads) and
  keeps them while it lasts; a player joining it fights in its weather, a fight among captains a player came on keeps
  its own, and what floats drifts down the wind of the fight it came from.
- **Many in a fight** (`battle.rs`). Any player not fighting and not in Overlook's home waters who comes within 750 m of
  a ship of a fight joins it, a fight with players in it too, their ship hove to under a number of their own; every
  player in it fights every captain, and players never harm one another (a ball passes through a ship of its own flag).
  A hostile ship at sea within 750 m of a fight joins it on its own side, under sail: it fights players and captains
  of other factions. Each comes in close ("Close in").
- **Close in** (`fight_close.rs`, `battle_join.rs`). No sea fight begins out of reach: a ship that comes into one
  farther than 250 m (`CLOSE_IN_M`) from the nearest ship still afloat in it under another flag (a met captain from
  the player, a joining player from the captains, a joining hostile ship from the players' ships, a Tithe ship's
  friendly quarry from it as their clash begins, the player who takes up a clash from its ships, a captain called in
  the World Editor or a fleet room from the ship it is called to) is brought in along its bearing to 250 m of it,
  keeping its heading and way, so ships closing at a fight's pace bear on each other some ten seconds in. Where the
  water there, or anywhere on its way in, is too shallow for its draught, where it would ground, or where it would lie
  within 10 m of another ship in the fight (past both their half lengths), it is tried 25 m farther out at a time, up
  to where it lay; then the same on its bearing swung 15 degrees either way at a time, up to 90, round a headland or a
  bank; with no such place it stays. A captain called that cannot be brought in is put to sea again elsewhere on the
  ring, up to 10 tries, before it stands off where it first floated
  ([[DFO's Ship Aim and Guns in All Four Directions Come Over, the Helm Lesson Is Overhauled, and Fights Begin Close]]).
  Each player sees the fight from their own ship: their view numbers it as the player's and the fight's first captain as
  its captain. A player whose ship goes down leaves it; when its last captain has left it, its players sail on from
  where it left them, each keeping their hurts. Everyone in it is told who joins.
- **Wary captains** fall only on a ship they outgun 1.25 to one by their fighting powers (`WARY_ODDS`), or one holed
  under 35% of its hull (`GRAPPLE_HULL`), by DFO's `takesPrize`: in a fight by their own mind, and at sea a wary ship
  steers for a player not fighting in its sight whose Sloop it would take as the Sloop's kept hull leaves it
  (`come_for`), and meets them within 750 m (`wary_takes`), never in Overlook's home waters.
- **What a player is told** goes to that player alone: the sea's snapshot is cut for each player, what floats, kept
  hurts, the sea's own messages and a deck's own snapshot reaching only those they are for.

## The aim, as DFO's

The aim comes over from DFO's own: the way it handles and its UI
([[DFO's Ship Aim and Guns in All Four Directions Come Over, the Helm Lesson Is Overhauled, and Fights Begin Close]]),
from DFO's `aimCamera.js`, `navalRender.js`, `navalHud.js`, `navalLoads.js` and `seaZoom.js`:

- **The battery** is the one the look bears on by its bearing off the bow (`sideForBearing`): the bow chasers within
  35° of dead ahead, the stern's fire barrels from 140°, between them the broadside on the side it looks to. It
  changes the moment the look crosses from one to the next, with nothing held, so a look turned while aiming carries
  the aim round to the next battery, still aiming
  ([[A Held Aim Swings Between the Sides, the Oversea View Keeps Its Height, and No Ship Is Sailed Through]]). While
  aiming a drag turns the look as it does out of the aim: across round the ship, up or down nearer or farther.
- **The eye** (`AimCamera`, `batteryEye`) eases over DFO's 0.22 s, smoothstepped, from the view's own to its
  battery's place, and home once let go. Over a broadside it stands 4 m out past its guns' middle along their fire,
  3 m toward the stern and 5.5 m up. Over the bow chasers it stands 5.5 m up and ahead along the keel, 4 m past them or
  1.2 m past the farthest reach of the hull and its canvas as set (DFO's own boxes), whichever is farther (`endEye`), so
  nothing of the ship stands between the eye and the arcs. Over the fire barrels it stands 5.5 m straight over their
  mouth, lifted 1.2 m clear of the hull and canvas there, so a barrel's fall and its ring lie under it. On its way out
  from the guns it stops 1.2 m short of any other ship's hull. From one battery to the next its place eases in the
  ship's own frame, so it slides round the hull and never jumps, and it rides the ship as drawn, its heave, pitch and
  heel. Only the eye moves: the view looks where the player looks, as wide as ever. A sinking ship's guns are silent:
  its eye never moves.
- **Where it lays** (`aimLook`): along the view's middle from the eye. Its bearing picks the battery; its range is
  how far out along that battery's fire it meets the water (DFO's `lookReach`: where the look meets the water while
  that moves out less than 30 m a degree, then on at that rate through the horizon, up to 0.35 rad over it); and its
  ray runs on from the eye, so a ship under the crosshair is laid on. Out of the aim the orbit keeps its own clamp; let
  go under it, the view eases back up into it over the same 0.22 s.
- **Firing**: letting go fires the battery the look bears on, as it stands (a quick click, let go before the eye has
  come round, fires where the look already is, as DFO's does), or the rules say why it cannot ("No fire
  barrels left.", a battery still loading). A left click while aiming holds fire; the sea's fight says "Hold fire."
- **The fight's camera** stands back from the ship's middle, 6 m over its waterline, at least as far as clears every
  part of the ship its look back passes through (`orbitClearance`): its hull's box and each sail's box as far as it
  swings, and 2 m more; the wheel's zoom goes no nearer. Swung fast, it eases out only that last metre: it never
  stands nearer than a metre clear.
- **The sight** (`seaSight.ts`): DFO's crosshair, a plus 4 px each way from its middle and a pixel thick, in
  rgba(219,209,173,0.85), at the view's middle whenever the fight is seen, in the sea's fights and the story's; under
  it, while aiming, DFO's aim line at the face's 11 px (DFO's 13) in the HUD's outline: the battery ("Port broadside",
  "Starboard broadside", "Bow chasers") and its shot, the range it is laid to (the mean of where each gun stops, out
  along the fire from the ship's ports), "(longest)" within a metre of its longest throw, " - on target" in red while
  it can fire, or dimmed " - reloading 4.2 s", " - braced" or " - guns silent". Over the stern it reads "Stern - roll
  a fire barrel", never red, dimmed " - no barrels" once they are rolled.
- **What the aim shows** (`aimOf`, drawn by `AimView`, one a GPU that every fight draws with, `aimViewOf`): each gun's
  unscattered flight, drawn through 18 points, to where the rules stop it on a ship or the sea (4 s of it where they
  answer none); a ribbon 0.003 of the view's height across at any distance, its edges fading over their last 0.3,
  dashed every 6 m of flight (the second half 0.35 as strong) and marching out at 9 m/s; where a ball falls on the sea
  and strikes nothing a ring flat on it, at least 1.6 m across its radius, and a post of light 3.4 m tall over it,
  fading as the square of its height, the ring DFO's foam ring (brightest at 0.7 of its radius, lit from 0.42 to 0.98
  of it, so a grazing look still reads it); where one strikes a ship a 2.2 m mark at the point struck. The fire
  barrels' lay is each barrel's fall from its mouth to where it lands, through 8 points, its height falling as the
  square of the way out, and a 2 m ring where it lands. DFO's three tones: brass laid, red on target (never for a
  barrel), grey while the battery cannot fire (loading, braced, its guns silent, its barrels gone). The ring is
  blended over the sea; the posts, strikes and arcs are light added onto the frame, unlit and unfogged; all are drawn
  over the finished picture after the water, hidden where the world's depth stands nearer.
- **The wheel**: while aiming a notch steps the load, but only after 0.18 s of quiet since the last, so a trackpad's
  stream of small turns steps it once; out of the aim it zooms the fight's camera, a notch half again nearer or
  farther, from 11.4 m (DFO's nearest, or as near as clears the ship) to the fight camera's own 75 m.
- **The screen**: a captain's plate stands under the compass, never over it; the sea's status line ("Fighting") stands
  in the top right corner while the fight's readout shows, off the sky the aim looks at.

The World Editor's fight and its fleet room aim the same way (`easedAimOf`), and draw the lay with `AimView` after the
water. Let go, the editor's camera eases back to its own place round the ship. The editor keeps its own camera: its
fight's orbit keeps no clearance off the ship (its zoom comes to 3 m).

## An ambush

The prologue's ambush ([[The Game Opens With a Story Mission at Sea]]) is the same fight, begun as `Fight::ambush`:
the player's Sloop put to sea as it lies, and each captain set where and how the story gives it, numbered from 1
on, its temper drawn from its own seed. Every one comes to fight the player's ship at once: bold whatever its temper,
and cruising straight for that ship until it is in sight (750 m). A captain set where the water does not float it is
refused. The
land door's begin takes an optional `captains` list (each one's `x`, `y`, heading, faction and rank, and an optional
`way` in m/s: given, it comes on under sail at it, else it lies at rest); its view carries every captain after the
first in `others`, as the sea room's wire does, each with its number in the fight (`id`, the first 1), as its events
name it: a captain gone from the fight is left out, and every plate, message and count follows it by that number. A
captain going down carries, besides its `founder`, how it will lie
once sunk (`sunk_founder`) and in how many seconds (`sinks_in`), so a drawing that lets go of the fight can carry it
on under as the rules would. A fight begun with more than one captain is sighted on the panel by how many and the
nearest ("3 ships are sighted, the nearest 820 m off."). The game's `SeaCombat` steps a fight
on any `FightSource`, the sea room's or the land door's, so the story's fight (`StoryFight`) is the sea's own: its
aim, lay, effects, HUD and bars, the player's ship's panel naming it (the Brig). The story places each captain by its
bearing off the player's bow and its distance, heading for the player's ship unless told, and puts every ship to sea
under the sail and way it was sighted with, its rig drawn on from the one it was last drawn with; hears from each step
a ball striking the player's ship, the player's striking a captain, a captain going down and one sunk; and its task
counts the ships left to beat. An ambush keeps rules of its own, and only it: it is fought to the end, so no captain
sails off out of it; the player's ship never goes down in it (a ball, a ram's recoil or a fire leaves it a point of
hull); and it is over (`beaten`) once every captain has sunk, is going down, or has struck, its crew having given up the
fight. It draws the player's ship as the Brig and every captain as a Sloop, each posed on the swell it is handed (a
storm's too), for the drawing only; a captain's hurts and its going down settle, trim and list it on that swell by what
the land door sends of each (`founder`). By the rules every ship in it is still a Sloop.

## In a fleet room

With `?room=` in the World Editor's address, Sail joins a fleet room ([[Server]]) instead, on the open sea: every
player's Sloop and every captain called in fight in one fight, the room's. F calls a captain onto the ring round the
player's Sloop, brought in to 250 m ("Close in") (four at most in a room), of the faction, rank and level chosen in the
panel (a Grey Tithe Major of no level if none), and fits the caller's ship at the ship level chosen ([[Ship Power]], "In
the fleet room"); X sends them all off. The Sloop's lay's arcs are laid in the
browser by the same functions the room fires by (`preview`), among the ships the room last showed.

## One crate, every machine

Alone, the fight lives in `land-wasm` beside the open landmass: a request begins it, steps it by the player's orders (up
to a second's ticks, presses on the first alone) or ends it, and opening another landmass ends it too. A begin may name
its captain's rank (a Major's unless it does), and the captain sails its hull, and the player's hull (the Sloop's
unless it does); each ship's answer names its hull. Its state
never crosses, so requests and answers are JSON. A scripted fight's fingerprint at the end of each leg is pinned
natively and through WebAssembly, and the same fight's against each hull ([[Agree to the Bit]]). In a fleet room the
room's crate holds the fight, and a browser predicts its own ship through `room-wasm` by the same steps.

## Limits

- The aim's station keeps clear of the rig's canvas and masts, not its shrouds, stays or spars: one may cross a corner
  of the view, as a Schooner's shroud does at the foot of its own. The Brig's and the Frigate's eyes stand among
  their courses' height, between the wedges their braced yards sweep, so in some winds a course's edge shows at a
  corner of the view.
- A captain's odds and the hulls' hull points (`captain::odds::hit_share_at`) count its gunners' scatter and window,
  not what they misjudge each volley, so a captain reckons itself a better shot than it is when it chooses to fight
  or run, and each hull's hull points are scaled to an exact gunner's fire.
- By night a bold hostile ship still meets a player within 750 m, and a player still joins a fight with players in it
  from 750 m, as by day: night sight holds for a hostile ship choosing whom to come for, not for its meeting them.
- Every Tithe captain sails their rank's hull, a friendly ship the traffic's; there are no other classes.
- A player's view of a fight shows its captains; the other players' Sloops in it are drawn from the sea's ships, where
  the fight has them, without their pose or hurts.
- In the story's ambush the player's ship is drawn as the Brig but sails and fights as a Sloop, and its captains
  never leave it but by sinking: one who runs is chased, and the fight waits for it.
- A captain's men give out at about four fifths of their hull at every rank, so their rank's run and strike shares of
  their hull are seldom reached; striking at them would take men who stand more blows, a Major's too.
- Two captains of one rank keep pace: a bold one gives up the chase of a wary one sailing away after 150 s.
- Players do not ram one another.
- The World Editor's fight and its fleet room draw no one aboard the captains' ships.
- At sea no waters by a port hold fewer hostile ships, and there is no notoriety. A voyage near a hostile ship is held,
  never stopped. A fight's land is the coasts' outlines.
- Above ×10 a bold ship is sighted only ahead, within its cone, kilometres out; at ×10 and below, and at rest, it
  comes anywhere a wary one does, where it cannot meet a ship holding its course. Following a coast round, it does not
  plan its way round an island.
- A hostile ship sails on the clock of the player nearest it, while another player's voyage is held as if it closed on
  them at their own: for the few ticks one player is nearest while it bears down on another, it may close faster
  than that one's hold allows.
- A page laying its guns is not told which of a ship's masts have fallen, so its lay may meet rig a ball now passes.
- A captain cruises on their course until they see a player's ship; none wanders.
- A magazine's blast is drawn only: it harms no ship.
- Hulls are kept apart by their boxes on the flat; the player's helm is not refused a turn into another hull: the ship
  is pushed back out of it.
