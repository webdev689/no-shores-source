// The captain's chart, held over the view as the storm's run begins: Saltmere's coast as it is, and beside it,
// faintly, the coast an older chart drew, falling short of the land past the town; the Brig's course pencilled in from
// the storm to the harbour. Nothing on it says which line is right, and no one remarks on it.
import type { ChartLines } from '../../cinema/chartLines.ts';
import type { Point2 } from '../../overworld/ground.ts';

const PARCHMENT = '#e6d7b4';
const EDGE = '#9c8152';
const INK = '#3a2c1c';

/** The chart drawn `width` by `height` pixels: parchment, the land washed and its coast inked over the old coast's
 *  faint line, and the course dashed in pencil to a cross where the Brig sails. */
export function drawChart(
  lines: ChartLines,
  context: OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const points = [...lines.coast, ...lines.old, ...lines.course];
  const eastings = points.map((point) => point[0]);
  const southings = points.map((point) => point[1]);
  const [left, top] = [Math.min(...eastings), Math.min(...southings)];
  const [wide, tall] = [Math.max(...eastings) - left || 1, Math.max(...southings) - top || 1];
  const scale = Math.min((width * 0.84) / wide, (height * 0.84) / tall);
  const [offX, offY] = [(width - wide * scale) / 2, (height - tall * scale) / 2];
  const onSheet = (point: Point2): Point2 => [offX + (point[0] - left) * scale, offY + (point[1] - top) * scale];
  const trace = (line: readonly Point2[]) => {
    context.beginPath();
    for (const [index, point] of line.map(onSheet).entries()) context[index ? 'lineTo' : 'moveTo'](point[0], point[1]);
  };
  context.fillStyle = PARCHMENT;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = EDGE;
  context.lineWidth = 3;
  context.strokeRect(1.5, 1.5, width - 3, height - 3);
  trace(lines.coast);
  context.closePath();
  context.fillStyle = 'rgba(122, 92, 48, 0.2)';
  context.fill();
  trace(lines.old);
  context.closePath();
  context.strokeStyle = 'rgba(58, 44, 28, 0.32)';
  context.lineWidth = 1;
  context.stroke();
  trace(lines.coast);
  context.closePath();
  context.strokeStyle = INK;
  context.lineWidth = 1.6;
  context.stroke();
  trace(lines.course);
  context.setLineDash([4, 3]);
  context.strokeStyle = 'rgba(52, 52, 60, 0.75)';
  context.lineWidth = 1.2;
  context.stroke();
  context.setLineDash([]);
  const [x, y] = onSheet(lines.course[0]);
  context.beginPath();
  context.moveTo(x - 4, y - 4);
  context.lineTo(x + 4, y + 4);
  context.moveTo(x + 4, y - 4);
  context.lineTo(x - 4, y + 4);
  context.stroke();
}
