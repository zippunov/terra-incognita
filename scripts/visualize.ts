// scripts/visualize.ts
import { writeFileSync } from 'fs';
import { join } from 'path';
import { generateLabyrinth } from '../src';
import { labyrinthToSVG } from '../src/visualize';

const CONFIG = {
  width: 12,
  height: 12,
  riverCount: 3,
  wormholeGroupCount: 2,
  wormholesPerGroup: 2,
  seed: 42,
};

const lab = generateLabyrinth(CONFIG);
const svg = labyrinthToSVG(lab);
const outPath = join(__dirname, '..', 'labyrinth.svg');
writeFileSync(outPath, svg, 'utf8');
console.log(`Written to ${outPath} (${lab.width}x${lab.height} labyrinth)`);
