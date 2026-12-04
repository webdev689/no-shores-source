// The game's boot: the interface's layers and the interface drawn over them, the rooms and the account, the sea room's
// module, the land's worker, the scene and its views, the world, and the place the player arrives at with its landmass
// opened as soon as the world is read, beside the movement rules, the forge and the Sloop. `game.ts` keeps the travel
// and actions on what this has made, and `gameFrame.ts` draws it.
import type { Gpu } from '../gpu.ts';
import { castOf } from '../nature/cast.ts';
import { woodsOf } from '../nature/woods.ts';
import { startMovementRules } from '../rules/movementRules.ts';
import { mainPortsOf } from '../rules/roster.ts';
import { SLOOP_HULL } from '../ships/hulls.ts';
import { openHull, ShipModels } from '../ships/shipModels.ts';
import { ShipLights } from '../ships/shipLights.ts';
import { startLandWorker } from '../terrain/landClient.ts';
import { loadLandTexts } from '../terrain/landTexts.ts';
import { worldShown } from './worldShown.ts';
import { EventPropsDraw } from './eventPropsDraw.ts';
import { FigureView } from './figureView.ts';
import { gearScreenOpen } from './gearScreen.ts';
import { arriving, type Flow } from './flow.ts';
import { forestAsked } from '../network/forestLink.ts';
import { StoryHost } from './prologue/host.ts';
import { warmStoryShips } from './prologue/storyStart.ts';
import { wakeOnGesture } from './uiSounds.ts';
import { openForge } from './forge.ts';
import { Hud } from './hud.ts';
import { landDrawers, loadCityAssets } from './landDrawers.ts';
import { type Landmass, openLandmass, terrainOf } from './landmass.ts';
import { accountOf, roomAsked, roomsFrom } from './rooms.ts';
import { keepBinds } from './bindsKept.ts';
import { keepGuild } from './guild/guildHeld.ts';
import { keepSites, siteOfWorld } from './guild/siteNames.ts';
import { GameScene } from './scene.ts';
import { roomModuleFrom } from './shipPanel.ts';
import { arrivalAt, loadWorld } from './worldData.ts';
import { FIRST_NODE } from './nodes.ts';
import { Stack } from '../ui/stack.ts';
import { DrawnInterface } from './drawnInterface.ts';
import { startSocial } from './social/social.ts';
import { devOnlyIgnored } from './devAddress.ts';

/** The most ships of one hull drawn at sea in a frame: the player's, the room's and the friendly ships near it. */
export const SEA_SHIPS = 16;

/** Boots the game behind the first veil, `shipScale` the size ships are drawn at each frame (a ruin's wrecks too). */
export async function bootGame(gpu: Gpu, canvas: HTMLCanvasElement, shipScale: () => number) {
  /** The interface's layers, each part of it drawn over the whole view. */
  const stack = new Stack();
  const hud = new Hud();
  stack.add((ui) => hud.node(ui));
  // K opens every control wherever the key strip offers it, except over the menu's gear screen, which has the keys.
  hud.controls.listen(() => hud.keysOffered && !gearScreenOpen());
  // The first tap or key wakes the sound, so the story's intro begins heard.
  wakeOnGesture();
  devOnlyIgnored(location.search);
  const asked = new URLSearchParams(location.search).get('at');
  // With `?at=` the page goes straight to a node; otherwise the story opens the game behind a tap to start. Playing
  // alone, `&forest=` goes on from a hub town into the block of its forest at that depth (`forestLink.ts`).
  const forestDepth = forestAsked(location.search);
  let flow: Flow = asked === null ? { mode: 'story' } : arriving(FIRST_NODE, 'Overlook');
  // The HUD starts veiled for loading; the story's tap to start stands in front of its loading instead.
  hud.veil(flow.mode === 'loading' ? flow.words : null);
  const story = flow.mode === 'story' ? new StoryHost(stack, canvas, () => hud.controls.open) : null;
  if (story) warmStoryShips();
  const base = import.meta.env.BASE_URL;
  const rooms = roomsFrom(roomAsked(location.search));
  const { link, session } = accountOf(location, localStorage, sessionStorage);
  if (link) void keepBinds(link);
  if (link) keepGuild(link);
  // The sea room's own module, for playing alone, fetched now; and the Sloop's build from it, for Manage's panel.
  const { module: roomModule, hulls: builtHulls } = roomModuleFrom(base);
  const land = startLandWorker();
  const scene = new GameScene(gpu);
  // The interface the game draws itself, once its face is read, alone until the game's frames begin.
  const ui = new DrawnInterface(gpu, canvas, stack);
  const figureView = new FigureView(gpu);
  /** The public events' props, drawn from the list the event's view sets each frame. */
  const eventProps = new EventPropsDraw(gpu);
  const shipModels = new ShipModels(openHull(gpu, SEA_SHIPS));
  const shipLights = new ShipLights(gpu);
  const read = Promise.all([loadWorld(base), loadLandTexts(base)]);
  // The landmass takes the land's worker seconds to open, so it opens as soon as the world is read, while the forge,
  // the movement rules and the Sloop still come.
  const opening = read.then(async ([world, landTexts]) => {
    // Only arriving at another city's social space waits for the rules' module, to learn whether it is a ruin.
    const another = asked !== FIRST_NODE && asked?.endsWith('-social');
    const mainPorts = another ? await roomModule.then(mainPortsOf).catch(() => null) : null;
    const start = (asked === null ? null : arrivalAt(world, asked, mainPorts)) ?? arrivalAt(world, FIRST_NODE);
    if (!start) throw new Error('the world has no Overlook to arrive at');
    if (start.node !== FIRST_NODE) {
      flow = arriving(start.node, start.name);
      if (flow.mode === 'loading') hud.veil(flow.words);
    }
    return { start, landmass: await openLandmass(land, world, landTexts, start.continent) };
  });
  const [[world, landTexts], movement, { forge, firstPerson, store }, sloop, { start, landmass }] = await Promise.all([
    read,
    fetch(`${base}movement.wasm`)
      .then((answer) => {
        if (!answer.ok) throw new Error(`movement.wasm: ${answer.status}`);
        return answer.arrayBuffer();
      })
      .then(startMovementRules),
    openForge(gpu, figureView),
    shipModels.load(SLOOP_HULL),
    opening,
  ]);
  // The chat, and the menu and Inspect holding Use on another player opens, over the HUD; after the interface, whose
  // keys it hears after them.
  startSocial(stack, link, session, () => forge);
  const { continents } = world;
  keepSites(siteOfWorld(world.nodes));
  // How far the sea's view last reached.
  const seaView = { reachM: 0 };
  const cityAssets = loadCityAssets(base);
  const biomeOf = (id: string) => continents.find((continent) => continent.id === id)?.climate ?? null;
  const drawersOn = (opened: Landmass) => landDrawers(gpu, opened, scene, biomeOf(opened.id), cityAssets, shipScale);
  const shown = worldShown(world);
  /** A landmass's land as the scene draws it, its biome's woods coloured on it past the reach of its drawn trees. */
  const terrainFor = (opened: Landmass) => {
    const biome = biomeOf(opened.id);
    return terrainOf(opened.view, biome ? woodsOf(castOf(biome)) : undefined);
  };
  scene.setLand(landmass.view, terrainFor(landmass), biomeOf(landmass.id));
  const views = { scene, figureView, eventProps, shipModels, shipLights, forge, firstPerson, store, sloop };
  const modules = {
    roomModule,
    builtHulls,
    land,
    movement,
    seaView,
    drawersOn,
    terrainFor,
    biomeOf,
    cityAssets,
  };
  return {
    hud,
    stack,
    ui,
    flow,
    forestDepth,
    story,
    rooms,
    link,
    session,
    world,
    landTexts,
    start,
    shown,
    landmass,
    ...views,
    ...modules,
  };
}
