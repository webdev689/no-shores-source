// A phone's marks for the foes it cannot see. Held upright a phone shows little to either side, so each foe outside the
// view within `THREAT.reach` of the player has a mark at the view's edge pointing to it, brighter as it nears, and a
// foe winding up a blow or drawing a shot on the player (`threatens`) is marked larger and gold, so a dodge can be
// timed. No mark stands on the stick where it waits, the arc of buttons or the top's buttons: one that would is moved
// up the side of the view clear of them. (A thumb holding the stick elsewhere covers what is under it.)
import { PHONE } from '../player/phone.ts';
import { arcOf, topButtonsOf, unitOf } from '../player/phoneLayout.ts';
import { stickHome, TOUCH } from '../player/touch.ts';
import type { Node } from '../ui/node.ts';
import { edgeArrow, threatens } from './cues.ts';
import type { HudFrame } from './hudFrame.ts';
import { clipOf } from './hudPlace.ts';

/** How far a foe is marked, metres; how near it stands at its brightest; how faint the farthest; how far in from the
 *  edge a mark stands, and its side and a threat's, interface pixels. */
export const THREAT = { reach: 15, nearest: 3, faint: 0.35, inset: 26, side: 24, threat: 34 } as const;
/** How high over a foe's feet its mark points, metres. */
const AIM_M = 1.1;

/** A mark at the view's edge: where it stands, the way it points (radians, 0 right, a quarter turn down), how bright,
 *  and whether its foe winds up a blow on the player. */
export interface ThreatMark {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly strength: number;
  readonly winding: boolean;
}

interface Area {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const inside = (spot: { x: number; y: number }, area: Area, margin: number): boolean =>
  spot.x > area.x - margin &&
  spot.x < area.x + area.width + margin &&
  spot.y > area.y - margin &&
  spot.y < area.y + area.height + margin;

/** `spot` at the edge of a view `width` by `height` interface pixels kept off the stick where it waits and the arc
 *  (moved up the nearer side over them) and off the top's buttons (moved down under them), a mark `side` across clear
 *  of each, all inside the screen's safe area; each measured as the phone's controls lay it, `inward` interface pixels
 *  to the page's CSS pixel. */
export function keptOffPhone<Spot extends { readonly x: number; readonly y: number }>(
  spot: Spot,
  width: number,
  height: number,
  side: number = THREAT.threat,
  inward: number = PHONE.width > 0 ? width / PHONE.width : 1,
): Spot {
  const margin = side / 2 + 2;
  const unit = unitOf(inward);
  // As many as the top's buttons ever are, so a mark keeps clear of whichever stand.
  const tops = topButtonsOf(width, height, 5, unit);
  const top: Area = {
    x: Math.min(...tops.map((box) => box.x)),
    y: 0,
    width: width - Math.min(...tops.map((box) => box.x)),
    height: Math.max(...tops.map((box) => box.y + box.height)),
  };
  const css = stickHome(width / inward, height / inward);
  const [home, reach] = [{ x: css.x * inward, y: css.y * inward }, TOUCH.reach * inward];
  // The stick's ring where it waits and as far again over it, where a thumb leaning it up from there brings it, down to
  // the view's foot, so a mark at the foot under it is moved too.
  const stick: Area = {
    x: home.x - reach,
    y: home.y - reach * 2,
    width: reach * 2,
    height: height - (home.y - reach * 2),
  };
  const below = [stick, arcOf(width, height, unit).box];
  // Inside the screen's safe area first (`PHONE.safe`): off a notch, the rounded corners and the home bar.
  const safe = PHONE.on ? PHONE.safe : { top: 0, right: 0, bottom: 0, left: 0 };
  const [least, most] = [
    { x: safe.left * inward + margin, y: safe.top * inward + margin },
    { x: width - safe.right * inward - margin, y: height - safe.bottom * inward - margin },
  ];
  const within = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));
  let kept: Spot = { ...spot, x: within(spot.x, least.x, most.x), y: within(spot.y, least.y, most.y) };
  for (const area of below)
    if (inside(kept, area, margin)) {
      const edge = kept.x < width / 2 ? Math.max(THREAT.inset, least.x) : Math.min(width - THREAT.inset, most.x);
      kept = { ...kept, x: edge, y: Math.min(kept.y, area.y - margin) };
    }
  if (inside(kept, top, margin)) kept = { ...kept, y: top.y + top.height + margin };
  return kept;
}

/** The marks for the foes of `frame` outside its view within `THREAT.reach` of the player, each at the view's edge
 *  kept off the phone's controls; none with the player nowhere. */
export function phoneThreatsOf(frame: HudFrame): ThreatMark[] {
  const own = frame.where(frame.player);
  if (!own) return [];
  return frame.foes.flatMap(({ view }): ThreatMark[] => {
    if (view.action.kind === 'dead') return [];
    const apart = Math.hypot(view.x - own[0], view.y - own[1]);
    if (apart > THREAT.reach) return [];
    const winding = threatens(view, frame.player);
    const edge = edgeArrow(
      clipOf(frame.matrix, [view.x, view.y, view.z + AIM_M]),
      frame.width,
      frame.height,
      THREAT.inset,
    );
    if (!edge) return [];
    const nearness = Math.min(1, Math.max(0, (THREAT.reach - apart) / (THREAT.reach - THREAT.nearest)));
    const kept = keptOffPhone(edge, frame.width, frame.height, winding ? THREAT.threat : THREAT.side);
    return [{ ...kept, strength: THREAT.faint + (1 - THREAT.faint) * nearness, winding }];
  });
}

const svgOf = (side: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}">${body}</svg>`;

/** A foe's mark's colours: its red, and the dark outline that never fades with it, so even a far mark keeps its edge
 *  against the world. */
export const THREAT_INK = { red: '#ff5a4a', outline: 'rgba(0,0,0,0.85)' } as const;
/** How faint the red of the farthest mark stands, so it still reads at 3:1 against its outline at night. */
const RED_LEAST = 0.65;

/** A foe's mark: a red chevron pointing its way, as bright as near, in a dark outline that stays whole; winding up on
 *  the player, larger, gold in a red ring. */
export function threatMarkNode(mark: ThreatMark): Node {
  const side = mark.winding ? THREAT.threat : THREAT.side;
  const head = `M${side * 0.2} ${side * 0.18} L${side * 0.88} ${side / 2} L${side * 0.2} ${side * 0.82} L${side * 0.38} ${side / 2}Z`;
  const turn = (mark.angle * 180) / Math.PI;
  const float = { to: 'screen', anchor: [0.5, 0.5], x: mark.x, y: mark.y, z: 1 } as const;
  if (mark.winding)
    return {
      width: side,
      height: side,
      through: true,
      picture: {
        key: 'phone threat true',
        source: {
          svg: svgOf(
            side,
            `<circle cx="${side / 2}" cy="${side / 2}" r="${side / 2 - 2}" fill="rgba(60,8,4,0.55)" stroke="${THREAT_INK.red}" stroke-width="2.5"/>` +
              `<path d="${head}" fill="#ffd24a" stroke="rgba(0,0,0,0.7)" stroke-width="1.5" stroke-linejoin="round"/>`,
          ),
        },
        turn,
      },
      float,
    };
  const layer = (key: string, body: string, opacity: number): Node => ({
    width: side,
    height: side,
    through: true,
    opacity,
    picture: { key, source: { svg: svgOf(side, body) }, turn },
    float: { to: 'parent', z: key.endsWith('outline') ? 1 : 0 },
  });
  return {
    width: side,
    height: side,
    through: true,
    float,
    children: [
      layer(
        'phone threat fill',
        `<path d="${head}" fill="${THREAT_INK.red}"/>`,
        RED_LEAST + ((1 - RED_LEAST) * (mark.strength - THREAT.faint)) / (1 - THREAT.faint),
      ),
      layer(
        'phone threat outline',
        `<path d="${head}" fill="none" stroke="${THREAT_INK.outline}" stroke-width="2" stroke-linejoin="round"/>`,
        1,
      ),
    ],
  };
}
