import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const projectDirectory = dirname(fileURLToPath(import.meta.url));
const outputDirectory = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDirectory, { recursive: true });
cpSync(join(projectDirectory, 'game'), join(outputDirectory, 'game'), { recursive: true, force: true });
cpSync(join(projectDirectory, 'screenshots'), join(outputDirectory, 'screenshots'), { recursive: true, force: true });

const dossier = buildDossier(outputDirectory, caps);
writeFileSync(join(outputDirectory, 'dossier.json'), dossier);
console.log(`Built ${join(outputDirectory, 'dossier.json')}`);
