// The company on the heads-up display, after Destiny 1's: each other member's nameplate at the top left, with their
// name and where they are, the leader's marked; and an invite waiting, said under them. It is drawn with the menu's
// layer, under the HUD's elements: shortcut: the veil is still an element, so while the player travels it hides the
// company, which stood over it as Destiny's loading screens show it; it shows over the veil again once the veil is
// drawn under the menu's layer.

import type { AccountLink, Roster } from '../network/accounts.ts';
import type { Child, Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { PHONE } from '../player/phone.ts';
import { GAP } from '../player/phoneLayout.ts';
import { stickZoneOf } from '../player/touch.ts';
import { phoneSide, vitalsDepth } from '../combat/hudLayout.ts';
import { CARD_GLASS, CARD_LINE } from './noticeCard.ts';
import { COMPANY_TOP } from '../plus/barFrame.ts';
import { emblemOf } from '../plus/emblemArt.ts';
import { ACCOUNT_CHANGED, ROSTER_HEARD } from './gearScreen.ts';
import { INK, emblemNode, words } from './gearNodes.ts';
import { placeWords } from './rosterRows.ts';

/** How often the company is asked for while playing, in milliseconds. */
const LOOK_MS = 20_000;

/** The Roster as the company's display last heard it, here or by the Social tab; null before it has, or for a guest. */
let heardRoster: Roster | null = null;
export const rosterNow = (): Roster | null => heardRoster;

/** Whether a player's name is in the viewer's company, by the roster the company's display last heard: their
 *  nameplate's green, else its blue. */
export function ofCompany(): (name: string) => boolean {
  const names = new Set((heardRoster?.company?.members ?? []).map((member) => member.name.toLowerCase()));
  return (name) => name !== '' && names.has(name.toLowerCase());
}

/** A nameplate's size, its emblem drawn at twice its cells; a phone's compact plate's, its emblem at its cells. */
const PLATE_WIDTH = 240;
const PLATE_HEIGHT = 48;
const COMPACT = { width: 168, height: 28, gap: 4 } as const;
/** The room kept under a phone's plates held upright for a toast's card, CSS px. */
const TOAST_ROOM = 48;
/** The pieces of the HUD a phone's plates stand under: the compass's column held upright, the vitals sideways. */
const OVER_PLATES = ['fight-compass', 'hud:compass', 'fight-banner', 'fight-boss', 'fight-target', 'fight-call'];

export class CompanyHud {
  private roster: Roster | null = null;

  /** Asks `link` for the company now and then, and hears the Social tab's Roster as it comes. */
  constructor(link: AccountLink | null) {
    if (!link) return;
    /** When the Roster was last heard, here or by the Social tab; and whether the account can have one at all. */
    let heardAt = -Infinity;
    let unnamed = false;
    const show = (roster: Roster | string) => {
      heardAt = performance.now();
      // A guest has no Roster: asked again only once the account changes. Accounts out of reach a moment keep the last
      // one heard, so the company's plates do not turn blue meanwhile.
      unnamed = typeof roster === 'string' && roster.startsWith('Add a username');
      this.roster = typeof roster !== 'string' ? roster : unnamed ? null : this.roster;
      heardRoster = this.roster;
    };
    const look = () => {
      if (!document.hidden && !unnamed) void link.roster().then(show);
    };
    look();
    // Asked for only when the Social tab has not heard it lately.
    setInterval(() => performance.now() - heardAt >= LOOK_MS && look(), LOOK_MS);
    addEventListener('overlook:company', look);
    addEventListener(ROSTER_HEARD, (event) => show((event as CustomEvent<Roster | string>).detail));
    addEventListener(ACCOUNT_CHANGED, () => {
      unnamed = false;
      [this.roster, heardRoster] = [null, null];
      look();
    });
  }

  /** The company this frame, at the top left; lower while the fight's vitals hold the top (`fighting`); on a phone as
   *  `ui` last laid its HUD (`phoneCompany`). */
  node(fighting: boolean, ui: Interface | null = null): Child {
    return PHONE.on && ui ? phoneCompany(this.roster, ui) : companyNode(this.roster, fighting);
  }
}

/** The company's nameplates and the first invite waiting, as `roster` gives them; nothing without one. */
export function companyNode(roster: Roster | null, fighting = false): Child {
  if (!roster?.me) return null;
  const own = roster.me.name;
  const plates = (roster.company?.members ?? [])
    .filter((member) => member.name !== own)
    .map((member): Node => ({
      width: PLATE_WIDTH,
      height: PLATE_HEIGHT,
      picture: emblemNode(emblemOf(member.emblem), 'plate', 120, PLATE_WIDTH, PLATE_HEIGHT).picture,
      children: [
        roster.company?.leader === member.name && {
          width: 14,
          height: 14,
          float: { to: 'parent' },
          picture: {
            key: 'leader corner',
            source: {
              draw: (context, width, height) => {
                context.fillStyle = '#f3cf6a';
                context.beginPath();
                context.moveTo(0, 0);
                context.lineTo(width, 0);
                context.lineTo(0, height);
                context.fill();
              },
            },
          },
        },
        {
          width: 'grow',
          height: 'grow',
          padding: [0, 0, 0, 56],
          direction: 'column',
          alignY: 'center',
          gap: 2,
          children: [
            words(member.tag ? `${member.name} [${member.tag}]` : member.name, 1, INK.word, { edge: 'shadow' }),
            words(placeWords(member.place), 1, 'rgba(242,239,230,0.8)', { edge: 'shadow' }),
          ],
        },
      ],
    }));
  const invite = roster.invites[0];
  if (plates.length === 0 && !invite) return null;
  return {
    direction: 'column',
    gap: 4,
    float: { to: 'safe', x: 28, y: fighting ? 140 : COMPANY_TOP, z: 18 },
    children: [
      ...plates,
      invite && {
        role: 'chip',
        padding: [6, 10],
        children: [words(`${invite.name} invites you to their company: answer in Social.`, 1, INK.answer)],
      },
    ],
  };
}

/** A phone's company (`CompanyHud.node`): each other member as a compact plate (their emblem and name, the leader's
 *  edge in brass) at the left, under the vitals held sideways and under the compass's column upright, as many as fit
 *  over the stick's zone; they take no fingers. An invite waiting is said in Social only. */
export function phoneCompany(roster: Roster | null, ui: Interface): Child {
  if (!roster?.me) return null;
  const own = roster.me.name;
  const members = (roster.company?.members ?? []).filter((member) => member.name !== own);
  if (members.length === 0) return null;
  const { width, height } = ui.size;
  const upright = height >= width;
  const over = upright
    ? Math.max(
        vitalsDepth(false),
        ...OVER_PLATES.map((id) => ui.boxOf(id)).map((box) => (box ? box.y + box.height : 0)),
      )
    : vitalsDepth(false);
  const top = over + GAP;
  const zone = stickZoneOf(width, height);
  // A toast's room kept under them upright, where the toasts stand: a toast says what is happening now.
  const room = zone.y - GAP - top - (upright ? TOAST_ROOM : 0);
  const fits = Math.max(0, Math.floor((room + COMPACT.gap) / (COMPACT.height + COMPACT.gap)));
  if (fits === 0) return null;
  const across = Math.min(COMPACT.width, Math.floor(width / 2 - phoneSide() - GAP));
  return {
    id: 'hud:company',
    direction: 'column',
    gap: COMPACT.gap,
    through: true,
    // At the left for either hand, under the vitals, which hold the top left either way.
    float: { to: 'screen', x: phoneSide(), y: top, z: 18 },
    children: members.slice(0, fits).map((member): Node => ({
      width: across,
      height: COMPACT.height,
      gap: 6,
      alignY: 'center',
      padding: [0, 8, 0, 2],
      fill: CARD_GLASS,
      outline: { width: 1, colour: roster.company?.leader === member.name ? '#f3cf6a' : CARD_LINE },
      children: [
        emblemNode(emblemOf(member.emblem), 'sign', 24, 24, 24),
        { width: 'grow', clip: true, children: [words(member.name, 1, INK.word, { edge: 'shadow' })] },
      ],
    })),
  };
}
