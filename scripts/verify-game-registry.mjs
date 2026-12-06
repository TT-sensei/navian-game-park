import { readFileSync } from 'node:fs';

const gamesSource = readFileSync('src/data/games.ts', 'utf8');
const uiSource = readFileSync('src/ui/ui-controller.ts', 'utf8');

const gameIds = [...gamesSource.matchAll(/\bid:\s*'([^']+)'/g)].map((match) => match[1]);
const factoryIds = [...uiSource.matchAll(/^\s*'([^']+)':\s*start[A-Za-z]+\s*,/gm)].map((match) => match[1]);

const duplicates = gameIds.filter((id, index) => gameIds.indexOf(id) !== index);
const missingFactories = gameIds.filter((id) => !factoryIds.includes(id));
const extraFactories = factoryIds.filter((id) => !gameIds.includes(id));

if (gameIds.length === 0) {
  throw new Error('No games were found in src/data/games.ts');
}
if (duplicates.length || missingFactories.length || extraFactories.length) {
  console.error('Game registry validation failed.');
  if (duplicates.length) console.error('Duplicate game IDs:', [...new Set(duplicates)].join(', '));
  if (missingFactories.length) console.error('Games without a factory:', missingFactories.join(', '));
  if (extraFactories.length) console.error('Factories without a game definition:', extraFactories.join(', '));
  process.exit(1);
}

console.log(`Game registry OK: ${gameIds.length} definitions, ${factoryIds.length} factories, no duplicates or missing entries.`);
