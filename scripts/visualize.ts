// scripts/visualize.ts
import { writeFileSync } from 'fs';
import { join } from 'path';
import { generateLabyrinth } from '../src.js';
import { labyrinthToSVG } from '../src/visualize.js';

const CONFIG = {
  width: 5,
  height: 5,
  riverCount: 1,
  wormholeGroupCount: 1,
  wormholesPerGroup: 2,
};

const lab = generateLabyrinth(CONFIG);
const svg = labyrinthToSVG(lab);
const outPath = join(__dirname, '..', 'labyrinth.svg');
writeFileSync(outPath, svg, 'utf8');
console.log(`Written to ${outPath} (${lab.width}x${lab.height} labyrinth)`);
