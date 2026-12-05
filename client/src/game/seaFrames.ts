// A frame at sea, as the game's frames step it (`gameFrame.ts`): the helm's controls, the ship and the fight, the held
// map, the friendly ships, the crews and the sea's HUD, and a washed-up player taken ashore.
import { type InputFrame, axis } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import type { CardAt } from '../player/cards.ts';
import type { Fallen } from './footRevive.ts';
import type { FrameParts } from './frameParts.ts';
import type { Playing } from './gameFrame.ts';
import { gearScreenOpen } from './gearWindow.ts';
import { ISLANDS, REGION, type Standing } from './hudLaw.ts';
import { arrivalFacing } from './nodes.ts';
import type { Drawer, Overlay } from './scene.ts';
import type { Sea } from './sea.ts';
import { fightHears } from './seaPointer.ts';
import { COURSE, courseOnPicture } from './phoneSea.ts';
import { showSeaHud } from './seaHud.ts';
import type { SeaShip } from './seaShips.ts';
import { deckHeard } from './seaTravel.ts';
import { chatAtSea, socialUp } from './social/social.ts';
import { MarkDraw } from '../combat/markDraw.ts';
import { SAMPLES } from '../water/waterView.ts';

/** What a sea frame shares with the frames on foot: the world's clock, the words told of why the player is not where
 *  they went, the drawers standing on the landmass, the HUD's word of the player's standing, and a run let go. */
export interface Shared {
  readonly clock: () => number;
  readonly toldNow: () => string[];
  readonly standing: (
    ships: readonly SeaShip[],
    figures: readonly CardAt[],
    fight?: { under: Drawer; over: Drawer },
  ) => Drawer[];
  readonly showStanding: (shown: Standing, fallen?: Fallen | null) => void;
  readonly outOfRun: () => void;
  /** Whether the world is not drawn this frame: a phone's menu over the whole view. */
  readonly hidden: () => boolean;
}

/** A drawer that draws nothing. */
const NO_DRAWER: Drawer = { drawInto: () => undefined };

/** The helm's controls in a frame: steered as far as they lean, sailing on and heaving to as pressed. */
export function steerAtHelm(here: Pick<Sea, 'helm'>, controls: InputFrame, seconds: number): void {
  here.helm(
    axis(controls, 'steerLeft', 'steerRight'),
    controls.pressed('sailOn'),
    controls.pressed('heaveTo'),
    seconds,
  );
}

/** The sea's frame for `playing`, drawn with `parts`. */
export function seaFramer(parts: FrameParts, playing: Playing, shared: Shared) {
  const { canvas, hud, input, scene, walker, firstPerson, footView, traffic, charting, drain } = parts;
  const { toldNow, standing, showStanding, outOfRun } = shared;
  let wasWalking = false;
  // The lines off decks, drawn with the ships' figures.
  const lineMarks = new MarkDraw(parts.gpu, SAMPLES);
  const lines: Drawer = { drawInto: (pass, fromEye) => lineMarks.drawSolid(pass, fromEye) };
  return (here: Sea, controls: InputFrame, seconds: number, size: { width: number; height: number }) => {
    const { flow, helmMap } = playing;
    const viewport = { width: canvas.clientWidth, height: canvas.clientHeight };
    const paused = flow.mode !== 'sea' || gearScreenOpen() || socialUp();
    // Her welcome is ashore only: a place left mid-welcome leaves nothing of the HUD set aside at sea.
    hud.quiet = false;
    chatAtSea(here.waterAt?.(here.position)?.name ?? null);
    // The sea by weather round the ship, reaching as far as the view last looked; the land's swell until it opens.
    const swell = parts.seaWeather()?.follow(here.position, parts.seaView.reachM, seconds) ?? scene.land?.swell;
    parts.eventProps.hang(null);
    outOfRun();
    // The helm's controls while the sea's own view is up: the map's and the deck's are their own, and a fight's its.
    if (!paused && !helmMap.shown) steerAtHelm(here, controls, seconds);
    const fight = here.fight;
    if (fight && !here.boarding.onDeck)
      fightHears(fight, { pad: input.padAlone, touch: input.touchAlone }, paused, seconds);
    const shown = here.frame({
      seconds,
      time: shared.clock(),
      viewport,
      turn: axis(controls, 'turnLeft', 'turnRight'),
      tilt: axis(controls, 'lookUp', 'lookDown'),
      swell,
      controls,
      paused,
    });
    playing.shipScale = shown.shipScale;
    // The rod off the deck: its prompt and reel meter (a boarded deck's foot shows its own), every deck line and every
    // school told.
    const fished = here.aboard.fishingWorld(shown.shot, shared.clock(), size.width / Math.max(1, size.height));
    if (!here.boarding.onDeck) hud.usePrompt.showUse(here.aboard.angled, here.aboard.angled?.held ?? null);
    hud.reel = fished.meter;
    parts.eventProps.set(fished.props);
    lineMarks.set(fished.marks, [0, 0, 0], shown.shot.eye);
    COURSE.at = PHONE.on ? courseOnPicture(here.passage.setFor, shown.shot, viewport) : null;
    // Alone the sea's word on the gear comes only here; online the room's connection hears it too.
    playing.quests.hear(playing.sea?.gear?.gear);
    playing.quests.frame(seconds, playing.after.past, paused, parts.music.fighting);
    playing.lore.hear(playing.sea?.gear?.gear);
    hud.toast(...toldNow(), ...playing.lore.toasts);
    const herDeck = here.boarding.drawn(footView, seconds, { size, viewport });
    for (const stir of shown.stirs) scene.stir(stir);
    parts.music.atSea(here, seconds);
    // Heard from the player: on a deck they boarded from their head there, in its ship's frame; else from their own
    // ship, in a fight as it sails now.
    const fought = here.fight;
    const boarded = here.boarding.heard;
    const ship = boarded?.ship ?? (fought ? [fought.lying.x, fought.lying.y] : here.position);
    if (fought) fought.heardFrom = boarded ? [boarded.head[0], boarded.head[1]] : ship;
    const voyage = { ...shown, deck: deckHeard(here), feet: walker.player.body, head: boarded?.head };
    const ear = boarded ? { eye: boarded.head, yaw: boarded.yaw } : shown.shot;
    parts.ambience.atSea(playing.landmass, ship, ear, voyage, seconds);
    // Back at the helm, or called to it, the pointer is the player's again.
    const afoot = here.aboard.walking || here.boarding.onDeck;
    if (wasWalking && !afoot && input.locked) document.exitPointerLock();
    wasWalking = afoot;
    const free = flow.mode === 'sea';
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    const hands = walker.you.dress.outfit.armour.gauntlets ?? null;
    const mapDraw = helmMap.frame(here, seconds, { free, viewport, dpr, hands }, parts.shown);
    // The map at the helm, or the player's own hands walking its deck in first person, over the finished picture.
    const after =
      mapDraw ??
      (shown.firstPerson
        ? (encoder: GPUCommandEncoder, view: GPUTextureView, over: Overlay) => firstPerson.draw(encoder, view, over)
        : undefined);
    parts.seaView.reachM = Math.max(0, shown.shot.eye[2]) * 6;
    const fleet = traffic.atSea(shown, parts.waterHere(), {
      seconds,
      time: shared.clock(),
      taken: here.sighted?.taken ?? new Set(),
    });
    // Walking its deck, what the player carries lights round them as it does ashore.
    const carried = shown.feet ? { left: walker.you.dress.outfit.left, feet: shown.feet } : undefined;
    const more = {
      ...{ hulls: fleet.hulls, after, focus: shown.focus, atSea: true, carried, drain: drain.share, dark: shown.dark },
      ...(swell ? { swell } : {}),
    };
    const ships = [...shown.ships, ...fleet.ships];
    const crews = parts.crews.cards(ships, shown.shot, viewport.height, seconds, shared.clock());
    const drawers = standing(ships, [...shown.figures, ...crews], herDeck ?? { under: NO_DRAWER, over: lines });
    if (!shared.hidden()) scene.draw(shown.shot, size, shared.clock(), seconds, drawers, more);
    // A boarder fallen on its deck is told so as on foot, Respawn with it.
    showStanding(here.boarding.standing ?? { kind: 'inside' }, here.boarding.foot?.fell ?? null);
    const { landmass, seaWord } = playing;
    // The status chip keeps the state alone; the watch's and the sea's word are DFO's toasts. In a fight the fight's
    // own messages say who is sighted, so the watch's last line gives way.
    const watched = here.watchWords && !here.fight ? [here.watchWords] : [];
    const school = here.aboard.schoolWords(herDeck !== null || here.fight !== null);
    const notices = [
      ...watched,
      ...here.aboard.fishingSaid(shared.clock()),
      ...(school ? [school] : []),
      ...(seaWord?.notices(here.sighted, shared.clock()) ?? []),
    ];
    showSeaHud(hud, here, shown, {
      landing: flow.mode === 'landing',
      onSea: flow.mode === 'sea',
      island: ISLANDS[landmass.id],
      region: REGION,
      clock: shared.clock(),
      build: parts.builtShip,
      waterline: parts.waterline(),
      charting: charting.busy,
      friendly: fleet.marks,
      notices,
      free: input.pointerFree && !paused,
      quests: playing.quests,
      chart: { nodes: playing.zones, layouts: landmass.layouts },
      past: playing.after.past,
    });
    // Only while sailing: a landing chosen, or under way, stands on the landmass open now.
    charting.tick(here.position, landmass.id, seconds, flow.mode === 'sea');
    parts.isleFrame();
    // Washed up, ashore once the fight's view has panned home, the ship lies moored and no landmass is opening.
    const ashore = flow.mode === 'sea' && !here.fight && !charting.busy ? seaWord?.ashore(landmass) : null;
    if (ashore)
      parts.travel(ashore.washUp, () =>
        parts.goFoot(ashore.node, arrivalFacing(ashore.node, playing.landmass.plan, null)),
      );
  };
}
