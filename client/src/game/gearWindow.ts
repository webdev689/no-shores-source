import type { Account, AccountLink } from '../network/accounts.ts';
import type { GearAsk, GearItem, GearState } from '../network/gearMessages.ts';
import { RARITIES, itemName } from '../player/gear.ts';
import type { Cards } from '../player/cards.ts';
import type { Picture } from '../player/picture.ts';
import { ItemPictures } from '../player/itemPictures.ts';
import { BINDS, keyNameOf } from '../player/input.ts';
import { announce } from '../ui/announce.ts';
import type { Child, Node } from '../ui/node.ts';
import type { Layer } from '../ui/stack.ts';
import type { Interface } from '../ui/ui.ts';
import { interfaceScale } from '../ui/interfaceSize.ts';
import { MARK, accountMark, markName } from './accountMark.ts';
import { AccountPanel } from './accountTab.ts';
import { AcquiredFeed } from './acquiredFeed.ts';
import { APPEARANCE_HINTS, appearancePage } from './appearance/appearancePage.ts';
import { APPEARANCE_KEY } from './appearanceButton.ts';
import { artOf, gearAskOf } from './artsCards.ts';
import { ARTS_HINTS, ART_DIAMOND_KEY, artsPage } from './artsPage.ts';
import { spellKey } from './artsRows.ts';
import { boardPage } from './bountyBoard.ts';
import { characterPage } from './characterPage.ts';
import { CompanyHud, rosterNow } from './companyHud.ts';
import { nameCard } from './gearCard.ts';
import { emblemOf } from '../plus/emblemArt.ts';
import { HINTS, SHELF_HINTS } from './gearHints.ts';
import { Holds } from './gearHold.ts';
import { type Hint, INK, pressNode, sizesOf } from './gearNodes.ts';
import {
  ACCOUNT_CHANGED,
  type GearHere,
  OPEN_AT,
  type Opening,
  TABS,
  type Tab,
  type View,
  setGearScreenOpen,
  setMenuOpen,
} from './gearScreen.ts';
import { cardFloat } from './gearCardFloat.ts';
import { PHONE_VIEW, TAB_PRESSES, bannerNode, bannerOn, footerNode, pageBody, screenNode, tabId } from './gearShell.ts';
import { pageSide, tabsNode, topNode } from './gearShell.ts';
import { stationHead } from './gearShell.ts';
import { inventoryPage } from './inventoryPage.ts';
import { Comparing, ITEM_NAME, itemPage } from './itemPage.ts';
import { HOURGLASS, Journal, type JournalSource } from './journalPage.ts';
import { Compendium, type CompendiumMore } from './compendium/compendiumPage.ts';
import type { Lore } from './compendium/lore.ts';
import type { MenuContext, PlainContext } from './menuPage.ts';
import { laterPage, shipPage } from './menuPages.ts';
import { Settings } from './settingsPage.ts';
import { besideOf, pressesIn } from './menuFocus.ts';
import { turnTabs } from './menuTabs.ts';
import { hush } from './npc/npcSpeech.ts';
import { isKeeperView, npcChoosing, npcHints, npcOpened, npcStepBack } from './npc/npcScreen.ts';
import { RosterPage, socialPage } from './rosterTab.ts';
import { GuildPage, guildPage } from './guild/guildPage.ts';
import { answerSaid } from './shipGear.ts';
import { shipTab } from './shipPages.ts';
import type { HullBuild, ShipPanel } from './shipPanel.ts';
import { stationPage, stationTitle } from './stationView.ts';
import { decoratePage } from './decor/decoratePage.ts';
import { homeDoorPage } from './decor/homeDoors.ts';
import { play } from './uiSounds.ts';
import { reelHoldsView } from './reels/reelPlayer.ts';

export { gearScreenOpen } from './gearScreen.ts';

/** The inventory's shelf shown first. */
const FIRST_SHELF = 'consumables';
/** The layer's own id, whose box is the view. */
const LAYER = 'gear-layer';

const isTab = (view: View): view is Tab => (TABS as readonly string[]).includes(view);
/** The views drawn from the player's gear; the rest need none. */
const ofGear = (view: View) =>
  view === 'character' ||
  view === 'inventory' ||
  view === 'ship' ||
  (!isTab(view) && view !== 'decorate' && view !== 'door');
/** The views of the gear shown where no room takes its asks (at sea), read only. */
const SEEN_AT_SEA: ReadonlySet<View> = new Set(['character', 'inventory']);

/**
 * The menu, after Destiny's, in the Enhanced Plus kit, drawn by the game: its tabs (Character (I), Inventory (O),
 * Journal, Compendium, Ship, Social, Guild, Settings), a station's screen in their place at its counter, and an item's
 * page over either. While open the world is dimmed and the pointer, keys and pad are its; Escape or the pad's B steps
 * back: the item's page, then a slot's flyout, then the menu. Gear shows as the room last sent it, each press an ask;
 * while `resting` (the story, all but the wreck, and a travel's fade) or a reel holds the view it never opens. The
 * Journal, the Compendium and the bounty board read `source`, the Compendium what is read with `lore`. Answers the
 * layer that draws it, with the company and what the player gains, shown in play too.
 */
export function startGearWindow(
  fighting: () => boolean,
  link: AccountLink | null,
  here: () => GearHere | null,
  ship: () => ShipPanel | null,
  travel: (place: string, name?: string) => string | null = () => null,
  resting: () => boolean = () => false,
  fed: () => GearHere | null = here,
  source: JournalSource | null = null,
  lore: Lore | null = null,
  hulls: () => readonly HullBuild[] | null = () => null,
): Layer {
  // Nor under a reel's black, where it would stand unseen and freeze the reel.
  const rests = () => resting() || reelHoldsView();
  // What the player gains shows at the right, in play and over the menu alike, its pieces drawn by the menu's forge.
  let pictures: ItemPictures | null = null;
  const picturesOf = (forge: Cards) => (pictures ??= new ItemPictures(forge));
  // `fed` is the feed's gear: at sea, the sea's word on it, where the menu shows none.
  const feed = new AcquiredFeed(fed, picturesOf);
  const company = new CompanyHud(link);
  const holds = new Holds();
  /** The holds of the gear seen at sea, whose pages lay no press: nothing on them charges. */
  const unheld = new Holds();
  const journal = new Journal(source);
  const compendium = new Compendium(source, lore);
  let view: View | null = null;
  let slot: number | null = null;
  /** Whether the Character page shows the worn Art's screen, and the Core slot whose flyout is open on it. */
  let arts = false;
  let artSlot: number | null = null;
  /** Whether the Character page shows the Appearance screen. */
  let appearance = false;
  /** The Core slot whose ask waits on the room's word. */
  let artPending: number | null = null;
  let shelf = FIRST_SHELF;
  let inspecting: number | null = null;
  const comparing = new Comparing();
  /** How many asks the room had answered when the menu opened: only a newer answer is shown. */
  let heard: number | null = null;
  /** The answer a refusal was last heard for, and the words last said. */
  let refusedAt: number | null = null;
  let said = '';
  /** The press to give the focus to on the next frame: a tab as the menu opens, a tile as a page over it closes. */
  let focusNext: string | null = null;
  /** Whether the menu opened since its last frame: the Escape that opened Settings is not its step back. */
  let fresh = false;
  /** The tile to give the focus back to once an item's page closes. */
  let returnTo: string | null = null;
  /** The press the menu last built with the focus, and the presses beside it, nearest first. */
  let held: { readonly id: string; readonly beside: readonly string[] } | null = null;
  /** The Roster and the account, asked of the accounts as Social or Settings opens and kept while it shows. */
  let [roster, guild]: [RosterPage | null, GuildPage | null] = [null, null];
  let accountPanel: AccountPanel | null = null;
  // Social and the account's lists show the Roster the company's display last heard at once, asked for afresh.
  const settings = new Settings(() =>
    link ? (accountPanel ??= new AccountPanel(link, undefined, { account, roster: rosterNow() })) : null,
  );
  let figure: { key: string; picture: Picture | null } = { key: '', picture: null };
  /** The player's name and account, once the accounts give them; and the gear the banner last showed. */
  let named: string | null = null;
  let account: Account | null = null;
  let bannerGear: GearState | null = null;
  /** The interface last drawn with, and the presses X opens the details of, by their ids. */
  let ui: Interface | null = null;
  let details = new Map<string, GearItem>();
  /** Where the menu's body was last laid. */
  let lastBody: { readonly width: number; readonly height: number } | null = null;
  /** Asked when a picture comes; the layer is drawn each frame, so it has nothing more to do. */
  const redraw = () => undefined;

  const shut = () => {
    holds.letGo();
    view = null;
    comparing.shown = false;
    // The timers go up with the Journal, so they never stand over another tab; the Compendium opens at its front.
    journal.up();
    compendium.reset();
    // Its keeper falls silent with it.
    hush();
    play('close');
    setGearScreenOpen(false);
    setMenuOpen(false);
    // The pages go with the menu, so nothing on them, a list asked for again among them, runs while it is shut.
    [roster, accountPanel] = [null, null];
    settings.show(settings.tab);
    ui?.focusOn(null);
  };
  /** Escape's one step back: the item's page, then the flyout, then the Art's screen, then the menu. With no gear
   *  shown (the room lost), none of those stands on the page, so the menu closes at once. */
  const back = () => {
    holds.letGo();
    if (!here()?.gear) {
      [inspecting, slot, artSlot, arts, appearance] = [null, null, null, false, false];
      npcStepBack();
    }
    if (inspecting !== null) [inspecting, focusNext] = [null, returnTo];
    else if (slot !== null) {
      // A key's focus goes back to the slot whose flyout closes; a pointer's would open the slot's card.
      if (view === 'character' && ui?.keyFocused) focusNext = `slot-${slot}`;
      slot = null;
    } else if (artSlot !== null) [artSlot, focusNext] = [null, `core-${artSlot}`];
    else if (npcStepBack()) return play('back');
    else if (view === 'journal' && journal.up()) focusNext = HOURGLASS;
    else if ((view === 'compendium' && compendium.back()) || (view === 'settings' && settings.back())) focusNext = null;
    else if (arts) [arts, focusNext] = [false, ART_DIAMOND_KEY];
    else if (appearance) [appearance, focusNext] = [false, APPEARANCE_KEY];
    else return shut();
    play('back');
  };
  const open = (wanted: View, onShelf?: string) => {
    if (view === wanted && onShelf === undefined) return shut();
    // A hold under way on the page left behind does not act on it unseen, nor does its card stay.
    holds.letGo();
    const opening = view === null;
    fresh ||= opening;
    if (wanted !== 'journal') journal.up();
    if (wanted !== 'compendium') compendium.reset();
    if (wanted === 'settings' && view !== 'settings') settings.show(settings.tab);
    [view, slot, inspecting, roster, accountPanel] = [wanted, null, null, null, null];
    [arts, artSlot, appearance] = [false, null, false];
    shelf = onShelf ?? FIRST_SHELF;
    if (opening) heard = here()?.gear?.answered ?? null;
    // The Guild's page is asked of the accounts as the menu first opens, so its tab shows it at once.
    if (opening && link) guild ??= new GuildPage({ link, here });
    npcOpened(wanted);
    play(opening ? 'open' : 'tab');
    setGearScreenOpen(true);
    setMenuOpen(true);
    document.exitPointerLock();
    // Opened, or moved to a station: the tab, or the station's first press.
    focusNext = isTab(wanted) ? tabId(wanted) : null;
  };
  /** The account's mark: Settings at its Account tab, from Settings too, where opening it again would shut it. */
  const toAccount = () => {
    settings.show('account');
    if (view !== 'settings') open('settings');
  };
  /** The page shown takes the step first when it has one of its own (a panel, a player's details, a keeper's choice);
   *  either way the hold under way is let go, so a step back never buys what was being held. */
  const stepOnce = () => {
    holds.letGo();
    if (inspecting === null && (view === 'social' ? roster : view === 'guild' ? guild : null)?.back())
      return play('back');
    back();
  };
  const nameAgain = () =>
    void link?.session().then((found) => {
      account = found;
      named = found?.username ?? null;
    });
  nameAgain();
  addEventListener(ACCOUNT_CHANGED, nameAgain);

  /** A page that needs no gear: the Journal, the Compendium, a home's Decorate, a page to come, Social or Settings. */
  const plainPage = (shown: View, plain: PlainContext, more: CompendiumMore): Node => {
    if (shown === 'journal') return journal.page(plain);
    if (shown === 'compendium') return compendium.page(plain, more);
    if (shown === 'decorate') return decoratePage(plain);
    if (shown === 'door') return homeDoorPage(plain);
    const later = isTab(shown) ? TAB_PRESSES[shown].later : undefined;
    if (later !== undefined) return laterPage(TAB_PRESSES[shown as Tab].label, later);
    if (shown === 'social')
      return socialPage(plain, link ? (roster ??= new RosterPage({ link, travel, heard: rosterNow() })) : null);
    if (shown === 'guild') return guildPage(plain, link ? (guild ??= new GuildPage({ link, here })) : null);
    const page = settings.node(plain);
    focusNext = settings.takeFocus() ?? focusNext;
    return page;
  };

  /** The figure, drawn once a dress, for the Character page and the account's mark. */
  const figureOf = (now: GearHere | null): Picture | null => {
    const dress = now?.dress ?? null;
    const key = dress ? JSON.stringify(dress) : '';
    if (now?.forge && dress && key !== figure.key) {
      figure = { key, picture: null };
      void now.forge
        .picture(dress, 'idle', 0)
        .catch(() => null)
        .then((picture) => {
          if (figure.key === key) figure.picture = picture;
          redraw();
        });
    }
    return figure.picture;
  };

  /** The menu this frame: the scrim and the window, its page, its footer, and the hover card. */
  const menu = (frame: Interface, shown: View, layer: { width: number; height: number }): Child[] => {
    const sizes = sizesOf(layer.width, layer.height, interfaceScale(devicePixelRatio));
    const live = here();
    // At sea no room takes the gear's asks: Character and Inventory show the sea's word, read only, as Inspect does.
    const now = live ?? (SEEN_AT_SEA.has(shown) ? fed() : null);
    const readOnly = live === null && now !== null;
    const gear = now?.gear ?? null;
    const station = isTab(shown) ? null : stationTitle(shown);
    figureOf(now);
    if (now?.forge) picturesOf(now.forge);
    // The room's word has come, so no ask of the Art's screen waits any more.
    if (gear && gear !== bannerGear) artPending = null;
    bannerGear = gear ?? bannerGear;
    // The presses of the frame.
    if (frame.clicked('press-close')) shut();
    if (frame.clicked('press-step')) stepOnce();
    if (view !== shown) return [];
    // The body as last laid stands in on a frame that has none yet (the menu just opened): no page laid at no width.
    const body = frame.boxOf('gear-body') ?? lastBody;
    lastBody = body;
    // The Art's, the Appearance and every station's screen stand to the body's edges; the rest inside its padding.
    const opened = station !== null ? Boolean(now?.gear) : appearance || (arts && Boolean(now?.gear?.arts));
    const bleed = (station !== null || shown === 'character') && opened && inspecting === null;
    const [aroundX, aroundY] = bleed ? [0, 0] : [2 * pageSide(), 24];
    const room = {
      width: Math.max(0, (body?.width ?? 0) - aroundX),
      height: Math.max(0, (body?.height ?? 0) - aroundY),
    };
    let card: { beside: string; content: () => Node } | null = null;
    /** Shows `content` in the hover card beside `beside` while `id` is under the pointer or has the keys' focus. */
    const cardFor = (id: string, content: () => Node, beside = id) => {
      if (frame.hovered(id) || (frame.focused(id) && frame.keyFocused)) card = { beside, content };
    };
    details = new Map();
    const dress = now?.dress ?? null;
    const picture = (item: GearItem) => (pictures && dress ? pictures.pictureOf(item, dress, redraw) : null);
    // Without gear, a station or the gear's pages say why; the plain pages need none.
    let page: Node | null = null;
    let item: ReturnType<typeof itemPage> | null = null;
    let aside: readonly Hint[] | null = null;
    let answer = '';
    let colour: string = INK.answer;
    /** The room's newest answer, said once as it comes: what a Vestige opened to, or why an ask was refused. */
    const hear = (held: GearState) => {
      const opened = held.items.find((each) => each.id === held.identified);
      const fresh = held.answered !== heard;
      // A refusal is heard once, when it comes.
      if (fresh && answerSaid(held.answer) !== '' && held.answered !== refusedAt) play('refused');
      if (fresh) refusedAt = held.answered;
      answer = !fresh ? '' : opened ? `Opened: ${itemName(opened)}.` : answerSaid(held.answer);
      colour = opened ? (RARITIES[opened.rarity]?.colour ?? INK.answer) : INK.answer;
    };
    if (!ofGear(shown)) {
      // The Compendium's take-back is refused in its words, as the gear's pages say theirs.
      if (shown === 'compendium' && gear) hear(gear);
      // The Compendium wears an emblem or a title, and draws pieces, while a room holds the player.
      const more = now ? { ask: (asked: GearAsk) => now.ask(asked), picture, forge: now.forge ?? null, dress } : {};
      page = plainPage(shown, { ui: frame, room, sizes, holds, card: cardFor }, more);
    } else if (!now || !gear) {
      // A room lost after the gear showed says so; with none yet, where gear is kept.
      const lost = bannerGear !== null ? 'Connection lost. Your gear returns once you reconnect.' : null;
      const why = now ? 'Loading…' : (lost ?? 'Your gear shows here on foot, online.');
      // Its papers show without the room's word on its power and crew.
      page =
        shown === 'ship'
          ? shipPage(ship(), sizes)
          : {
              width: 'grow',
              alignX: 'center',
              padding: [48, 0],
              children: [{ maxWidth: 420, text: { words: why, size: sizes.name, colour: INK.faint, align: 'center' } }],
            };
    } else if (readOnly) {
      // Nothing on it asks, opens or is held: no flyout, no item's page, no Art's or Appearance screen.
      const context: MenuContext = {
        ...{ ui: frame, gear, ask: () => undefined, picture, figure: figure.picture, room, sizes, card: cardFor },
        ...{ holds: unheld, inspect: () => undefined, details: () => undefined, atVault: false, inspected: true },
        ...{ forge: now.forge ?? null, dress },
      };
      [inspecting, slot, arts, artSlot, appearance] = [null, null, false, null, false];
      page =
        shown === 'character'
          ? characterPage(context, null, () => undefined)
          : inventoryPage(context, shelf, (chosen) => (shelf = chosen));
    } else {
      hear(gear);
      const context: MenuContext = {
        ui: frame,
        gear,
        ask: (asked) => now.ask(asked),
        picture,
        figure: figure.picture,
        room,
        sizes,
        holds,
        card: cardFor,
        inspect: (inspected) => {
          inspecting = inspected.id;
          // The page is read from its name; once it closes, the focus goes back to the tile it was asked from.
          [returnTo, focusNext] = [frame.focusedId ?? `item-${inspected.id}`, ITEM_NAME];
        },
        details: (id, detailed) => details.set(id, detailed),
        atVault: shown === 'vault',
        forge: now.forge ?? null,
        dress,
        ...(gear.arts && {
          arts: () => {
            [arts, artSlot, slot] = [true, null, null];
            // The screen is read from its Anima.
            const worn = artOf(gear.arts?.art ?? 0);
            focusNext = worn ? spellKey(worn.anima) : null;
          },
        }),
        appearance: () => ((appearance = true), (slot = null)),
      };
      // An officer paid off while their page was open leaves no page for Escape to step back from.
      if (shown === 'ship' && !gear.ship?.officers.some((officer) => officer.id === slot)) slot = null;
      // Under an item's page the menu's own page is not laid, so neither the pointer nor the keys reach it.
      const inspected = gear.items.find((each) => each.id === inspecting);
      if (!inspected) inspecting = null;
      if (inspected) page = null;
      else if (shown === 'character' && arts && gear.arts) {
        page = artsPage(context, {
          open: artSlot,
          choose: (chosen) => (artSlot = chosen),
          pending: artPending,
          ask: (asked) => {
            if (asked.kind === 'setCore') artPending = asked.slot;
            now.ask(gearAskOf(asked));
          },
          focus: (id) => (focusNext = id),
        });
        aside = ARTS_HINTS;
      } else if (shown === 'character' && appearance) {
        page = appearancePage(context);
        aside = APPEARANCE_HINTS;
      } else if (shown === 'character') page = characterPage(context, slot, (chosen) => (slot = chosen));
      else if (shown === 'inventory') page = inventoryPage(context, shelf, (chosen) => (shelf = chosen));
      else if (shown === 'ship')
        // On its tab the officer whose page is open stands in the slot's place, so Escape steps back from it.
        page = shipTab(context, ship(), [shelf, slot], (part, officer) => ([shelf, slot] = [part, officer]));
      else if (shown === 'board') page = boardPage(context, () => source?.week()?.today.endsAt ?? null);
      else if (!isTab(shown)) {
        page = stationPage(context, shown, hulls(), [shelf, slot], (part, hull) => ([shelf, slot] = [part, hull]));
        if (isKeeperView(shown) && npcChoosing()) aside = npcHints(shown);
      }
      item = inspected ? itemPage(context, inspected, back, comparing) : null;
    }
    if (answer !== said && answer) announce(answer);
    said = answer;
    // A Vestige opens with a click only at the Mage's counter, so the footer offers it only there.
    const opens: readonly Hint[] =
      gear?.atMage && gear.vestiges.some((each) => !each.vaulted) ? [['Click', 'Open a Vestige']] : [];
    // A board shut before the prologue takes nothing in or out, so it offers no keys.
    const shutBoard = shown === 'board' && gear?.prologueDone === false;
    const hints = !ofGear(shown)
      ? (HINTS[shown] ?? [])
      : !gear || shutBoard || readOnly
        ? []
        : item
          ? []
          : (aside ??
            (shown === 'inventory'
              ? [...opens, ...(SHELF_HINTS[shelf] ?? [])]
              : (HINTS[shown] ?? npcHints(shown) ?? [])));
    const actions: Child[] = item
      ? [...item.presses]
      : [
          slot !== null || aside || (shown === 'settings' && settings.deeper)
            ? pressNode('press-step', 'Back', 'button', 'Esc', sizes.label)
            : pressNode('press-close', 'Close', 'button', 'Esc', sizes.label),
        ];
    const head: Child[] = [
      topNode(
        station
          ? stationHead(station, layer, frame)
          : tabsNode(
              frame,
              shown,
              frame.boxOf('gear-top')?.width ?? layer.width - 64,
              layer,
              sizes.label,
              // The Compendium wears Destiny's diamond while a chapter found waits unread, or a title earned unseen.
              (tab) => tab === 'compendium' && compendium.marked(),
            ),
        // On the Journal DFO's hourglass stands in the account mark's place.
        shown === 'journal'
          ? journal.hourglass(frame)
          : accountMark(frame, account, figure.picture, toAccount, sizes.ratio),
        layer.width,
        // The menu's own tabs say a phone's game is in beta; a keeper's name stands alone, centred on its window.
        station === null,
      ),
      // An item's page on a short screen takes the banner's room back, as every page does on a phone held sideways; a
      // station's crest holds what it shows.
      (named !== null || bannerGear !== null) &&
        !(item && sizes.short) &&
        layer.height >= PHONE_VIEW.height &&
        station === null &&
        bannerOn(shown) &&
        bannerNode(frame, emblemOf(bannerGear?.emblem ?? 0), named, bannerGear, gear, shown !== 'inventory', sizes),
    ];
    cardFor(MARK, () => nameCard(sizes, markName(account)));
    // The Art's screen, a keeper's and the bounty board's are laid to the body's height, a keeper's rows scrolling in
    // it; the rest scroll.
    const scrolls = item === null && !(bleed && !appearance) && !isKeeperView(shown) && shown !== 'board';
    const bodyNode = pageBody(frame, scrolls, bleed, [page, item?.page]);
    const screen = screenNode(layer, head, bodyNode, footerNode(answer, colour, hints ?? [], actions, sizes));
    const shownCard: { beside: string; content: () => Node } | null = card;
    return [...screen, shownCard && cardFloat(frame, shownCard, sizes.card, layer)];
  };

  /** The focus given where the page built anew asks: to the press asked for, or, should the focused press have gone
   *  (dismantled, worn, sold), to the one beside it still there, else to the chosen tab. */
  const keepFocus = (frame: Interface, built: Node) => {
    const presses = pressesIn(built);
    if (focusNext !== null && presses.includes(focusNext)) [focusNext] = [null, frame.focusOn(focusNext)];
    const focused = frame.focusedId;
    if (focused !== null && held?.id === focused && !presses.includes(focused)) {
      const tab = view !== null && isTab(view) ? tabId(view) : null;
      frame.focusOn(held.beside.find((id) => presses.includes(id)) ?? tab);
    }
    const now = frame.focusedId;
    held = now !== null && presses.includes(now) ? { id: now, beside: besideOf(built, now) } : null;
  };

  /** The layer: the company, the menu while it is open, what the player gains, and where holds acted. */
  const layer: Layer = (frame) => {
    ui = frame;
    // Where the menu may no longer open (the story's wreck over, its gear let go), an open one shuts, so it never
    // keeps the keys from what plays after it.
    if (view !== null && rests()) shut();
    // Escape, or the pad's B, steps back once, letting go of a hold under way before it could act.
    if (view !== null && frame.escaped && !fresh) stepOnce();
    fresh = false;
    holds.frame(frame);
    const box = frame.boxOf(LAYER) ?? { width: innerWidth, height: innerHeight };
    if (focusNext && view !== null && frame.boxOf(focusNext)) [focusNext] = [null, frame.focusOn(focusNext)];
    const sizes = sizesOf(box.width, box.height, interfaceScale(devicePixelRatio));
    if (view !== null)
      turnTabs(
        frame,
        () => view,
        (tab) => open(tab),
        (tab) => (focusNext = tabId(tab)),
      );
    const shown = view;
    const children: Child[] = [
      // The company stands under the fight's vitals while they show.
      company.node(fighting(), frame),
      ...(shown !== null ? menu(frame, shown, box) : []),
      feed.node(sizes, box, view !== null),
      ...holds.burstNodes(),
    ];
    holds.end();
    const built: Node = { id: LAYER, width: 'grow', height: 'grow', children };
    if (view !== null) keepFocus(frame, built);
    return built;
  };

  addEventListener(OPEN_AT, (event) => {
    if (rests()) return;
    const { view: wanted, shelf: onShelf, toggle, outpost } = (event as CustomEvent<Opening>).detail;
    if (outpost && link) (guild ??= new GuildPage({ link, here })).open('outposts', outpost);
    if (view !== wanted || onShelf !== undefined || toggle) open(wanted, onShelf);
  });
  addEventListener(
    'keydown',
    (event) => {
      const key = event.key.toLowerCase();
      const bound = (id: 'character' | 'inventory' | 'details' | 'compare') =>
        BINDS.now[id].keys.includes(keyNameOf(event));
      // A drawn field typed in anywhere keeps its letters.
      const typing = Boolean(ui?.typing);
      const opens = !typing && !rests() && (bound('character') || bound('inventory'));
      if (!opens && view === null) return;
      // While the menu is open, a key meant for nothing on it never reaches the game; the drawn menu has heard it.
      if (view !== null) event.stopPropagation();
      // Escape steps back as the drawn menu hears it (`escaped`), as the pad's B does.
      if (key === 'escape') event.preventDefault();
      else if (bound('details') && !typing) {
        // X shows the focused piece's details, as a right press does.
        const shown = ui?.focusedId ? details.get(ui.focusedId) : undefined;
        if (!shown) return;
        event.preventDefault();
        inspecting = shown.id;
        [returnTo, focusNext] = [ui?.focusedId ?? null, ITEM_NAME];
      } else if (
        bound('compare') &&
        !typing &&
        inspecting !== null &&
        !event.repeat &&
        !event.ctrlKey &&
        !event.metaKey
      ) {
        // C sets the piece worn beside an item's page, or takes it away, as its press does; Ctrl+C copies.
        event.preventDefault();
        comparing.toggle(here()?.gear ?? null, inspecting);
      } else if (opens && !event.repeat) {
        event.preventDefault();
        open(bound('character') ? 'character' : 'inventory');
      } else if (key === 't' && view === 'journal' && !typing && !event.repeat && !event.ctrlKey && !event.altKey) {
        // T drops the timers, or takes them up.
        event.preventDefault();
        journal.toggle();
      } else if (key === 'tab') {
        // Tab walks the drawn menu, which has heard it, and never the page's elements behind it.
        event.preventDefault();
      } else if (!typing) {
        const chord = event.ctrlKey || event.metaKey || event.altKey;
        if (holds.key(event.key, true, event.repeat, chord)) event.preventDefault();
      }
    },
    { capture: true },
  );
  addEventListener('keyup', (event) => holds.key(event.key, false), true);
  // A window left mid-hold never hears its keys let go there, so leaving it lets go.
  addEventListener('blur', () => holds.blur());
  document.addEventListener('visibilitychange', () => holds.blur());
  return layer;
}
