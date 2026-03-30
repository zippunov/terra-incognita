// src/visualize.test.ts
import { generateLabyrinth } from './index.js';
import { labyrinthToSVG } from './visualize.js';

const lab = generateLabyrinth({
  width: 6,
  height: 6,
  riverCount: 1,
  wormholeGroupCount: 1,
  wormholesPerGroup: 2,
  seed: 1,
});

describe('labyrinthToSVG', () => {
  let svg: string;

  beforeAll(() => {
    svg = labyrinthToSVG(lab);
  });

  it('returns a valid SVG string', () => {
    expect(svg).toMatch(/^<svg /);
    expect(svg).toMatch(/<\/svg>$/);
  });

  it('sets SVG dimensions from labyrinth size', () => {
    const CELL_PX = 64;
    expect(svg).toContain(`width="${lab.width * CELL_PX}"`);
    expect(svg).toContain(`height="${lab.height * CELL_PX}"`);
  });

  it('defines icon symbols in <defs>', () => {
    expect(svg).toContain('<symbol id="icon-arsenal"');
    expect(svg).toContain('<symbol id="icon-hospital"');
    expect(svg).toContain('<symbol id="icon-treasure"');
    expect(svg).toContain('<symbol id="icon-exit"');
    expect(svg).toContain('<symbol id="icon-wormhole"');
  });

  it('renders a <rect> for every cell', () => {
    const rectCount = (svg.match(/<rect /g) ?? []).length;
    expect(rectCount).toBe(lab.width * lab.height);
  });

  it('uses arsenal color for arsenal cell', () => {
    expect(svg).toContain('fill="#ffd9b3"');
  });

  it('places a <use> icon for the arsenal cell', () => {
    expect(svg).toContain('href="#icon-arsenal"');
  });

  it('places a <use> icon for the hospital cell', () => {
    expect(svg).toContain('href="#icon-hospital"');
  });

  it('places a <use> icon for the treasure cell', () => {
    expect(svg).toContain('href="#icon-treasure"');
  });

  it('places a <use> icon for the exit cell', () => {
    expect(svg).toContain('href="#icon-exit"');
  });

  it('places a <use> icon for the wormhole cell', () => {
    expect(svg).toContain('href="#icon-wormhole"');
  });

  it('renders wall lines', () => {
    expect(svg).toContain('<line ');
  });

  it('renders river flow arrows', () => {
    // River cells use blue tint
    expect(svg).toContain('fill="#b3d9f7"');
    // Flow arrows rendered as <polygon>
    expect(svg).toContain('<polygon ');
  });
});
