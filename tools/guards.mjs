// Proves that the checks notice something: breaks the game on purpose, one place at a time, in a copy, and expects the tests to fail each time.
//   node tools/guards.mjs [part/parts]
import { spawn } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'),
  SIM = 'test/sim.test.mjs',
  AI = 'test/ai.test.mjs',
  PAGE = 'test/page.test.mjs',
  ART = 'test/art.test.mjs';
/** [what goes wrong, file, text, what stands there instead, which test must see it] */
const BREAKS = [
  [
    'someone on the floor can be hit',
    'site/js/sim.js',
    "!['fly', 'down', 'up', 'win']",
    "!['fly', 'up', 'win']",
    SIM,
  ],
  [
    'one swing hits many times',
    'site/js/sim.js',
    "f.act !== 'attack' || f.landed",
    "f.act !== 'attack'",
    SIM,
  ],
  ['a string of hits never ends', 'site/js/sim.js', 'combo >= 7', 'combo >= 99', SIM],
  [
    'blocked acorns can kill',
    'site/js/sim.js',
    'max(1, f.health - (m.chip ?? 0))',
    'max(0, f.health - (m.chip ?? 0))',
    SIM,
  ],
  ['the two walk out of the picture', 'site/js/sim.js', '> STAGE.apart', '> STAGE.apart * 9', SIM],
  ['the guard never breaks', 'site/js/sim.js', 'if (guard <= 0)', 'if (guard <= -99)', SIM],
  [
    'player 1 always lands first',
    'site/js/sim.js',
    'moved.map((f, i) => strike(f, moved[1 - i]))',
    'moved.map((f, i) => (i && strike(moved[0], f) ? null : strike(f, moved[1 - i])))',
    SIM,
  ],
  ['both down is no draw', 'site/js/sim.js', "dead[0] && dead[1] ? 'draw'", "false ? 'draw'", SIM],
  ['the clock does not end a round', 'site/js/sim.js', 'if (clock === 0)', 'if (clock < 0)', SIM],
  ['three rounds are needed to win', 'site/js/sim.js', 'f.wins >= 2', 'f.wins >= 3', SIM],
  ['blows count before the bell', 'site/js/sim.js', "phase: go ? 'fight' : 'ready'", "phase: 'fight'", SIM],
  ['early presses are forgotten', 'site/js/sim.js', 'f0.asked && f0.asked.left > 1', 'false', SIM],
  ['the special is free', 'site/js/sim.js', 'return !m.cost || f.meter >= m.cost;', 'return true;', SIM],
  [
    'a match is changed in place',
    'site/js/sim.js',
    'const tick = match.tick + 1,',
    'const tick = ++match.tick,',
    SIM,
  ],
  ['a fist reaches further than it looks', 'site/js/rules.js', 'reach: [26, 132]', 'reach: [26, 190]', SIM],
  [
    'hard is as weak as easy',
    'site/js/ai.js',
    'block: 0.82, late: 2, pause: 3, bold: 0.9, special: 0.95',
    'block: 0.3, late: 8, pause: 20, bold: 0.56, special: 0.5',
    AI,
  ],
  ['two players share the keys', 'site/js/keys.js', "mode === '2p' ? P1", "mode === '3p' ? P1", PAGE],
  [
    'rubbish in the memory is believed',
    'site/js/app.js',
    'export const restore',
    'export const restore = (saved) => ({ ...FRESH, ...saved });\nconst restore_',
    PAGE,
  ],
  ['a frame is out of date', 'art/acts.mjs', 'tail: [6, -66, 12]', 'tail: [6, -65, 12]', ART],
];

const [part, parts] = (process.argv[2] ?? '1/1').split('/').map(Number),
  mine = BREAKS.filter((_, i) => i % parts === part - 1),
  run = (dir, file) =>
    new Promise((ok) =>
      spawn('node', ['--test', file], { cwd: dir, stdio: 'ignore' }).on('exit', (code) => ok(code)),
    );
async function tryOne([what, file, from, to, test]) {
  const dir = await mkdtemp(join(tmpdir(), 'attic-'));
  try {
    for (const name of ['site', 'art', 'test', 'tools', 'package.json'])
      await cp(join(root, name), join(dir, name), { recursive: true });
    await symlink(join(root, 'node_modules'), join(dir, 'node_modules'));
    const text = await readFile(join(dir, file), 'utf8');
    if (text.split(from).length !== 2) return `NOT FOUND ONCE ${what}: ${file} "${from}"`;
    await writeFile(
      join(dir, file),
      text.replace(from, () => to),
    );
    return (await run(dir, test)) === 0 ? `MISSED  ${what}` : `noticed ${what}`;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const lines = [],
  waiting = [...mine];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (waiting.length) lines.push(await tryOne(waiting.shift()));
  }),
);
const bad = lines.filter((l) => !l.startsWith('noticed'));
console.log(`${lines.sort().join('\n')}\n${lines.length - bad.length} of ${lines.length} noticed`);
process.exit(bad.length ? 1 : 0);
