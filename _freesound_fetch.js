const fs = require('fs');
const path = require('path');

const ROOT = 'R:/Progect DEV/DCL/sphere_198x';
const OUT = path.join(ROOT, 'assets/audio');
const CREDITS_PATH = path.join(ROOT, 'CREDITS.md');

function readKey() {
  const envPath = path.join(ROOT, '.env');
  const env = fs.readFileSync(envPath, 'utf8');
  const m = env.match(/^FREESOUND_API_KEY=(.*)$/m);
  if (!m) throw new Error('FREESOUND_API_KEY not found in .env');
  return m[1].trim();
}

const KEY = readKey();

const TRACKS = [
  { file: 'turret_fire.mp3', queries: ['retro laser shot', 'blaster shot', 'laser shot'], maxDur: 1.2 },
  { file: 'shield_hit.mp3', queries: ['energy ricochet', 'ricochet spark', 'bullet ricochet'], maxDur: 0.8 },
  { file: 'shield_break.mp3', queries: ['power down', 'emp discharge', 'electric discharge'], maxDur: 1.8 },
  { file: 'hull_hit.mp3', queries: ['metal thud', 'armor hit', 'metal impact'], maxDur: 0.8 },
  { file: 'overheat_alarm.mp3', queries: ['alarm beep steam', 'steam hiss', 'warning beep'], maxDur: 1.5 },
  { file: 'hazard_warning.mp3', queries: ['radar target lock', 'missile lock warning', 'alarm'], maxDur: 2.5 },
  { file: 'mortar_impact.mp3', queries: ['explosion', 'deep explosion', 'bomb explosion'], maxDur: 1.8 },
  { file: 'limbo_teleport.mp3', queries: ['phase shift whoosh', 'sci-fi whoosh', 'teleport whoosh'], maxDur: 1.5 },
  { file: 'victory_explosion.mp3', queries: ['dramatic explosion', 'multi burst explosion', 'big explosion'], maxDur: 4.5 }
];

async function search(query, maxDur) {
  const url = `https://freesound.org/apiv2/search/text/?query=${encodeURIComponent(query)}&token=${encodeURIComponent(KEY)}&fields=id,name,username,license,previews,duration&page_size=8&sort=score`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Freesound search HTTP ${res.status}`);
  const json = await res.json();
  let best = null;
  for (const s of json.results || []) {
    const preview = s.previews && (s.previews['preview-hq-mp3'] || s.previews['preview-lq-mp3']);
    if (!preview) continue;
    if (s.duration !== undefined && s.duration > maxDur * 1.5) continue;
    best = { sound: s, preview };
    break;
  }
  return best;
}

async function download(url, dest) {
  const res = await fetch(url, { headers: { Accept: 'audio/mpeg' } });
  if (!res.ok) throw new Error(`Download HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return buf.length;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const credits = [];
  for (const t of TRACKS) {
    const dest = path.join(OUT, t.file);
    let result = null;
    for (const q of t.queries) {
      console.log(`Searching: ${t.file} query="${q}"`);
      try {
        result = await search(q, t.maxDur);
        if (result) break;
      } catch (e) {
        console.log(`  query failed: ${e.message}`);
      }
    }
    if (!result) {
      console.log(`  NO RESULT for ${t.file}`);
      credits.push({ file: t.file, id: null, name: null, author: null, license: null });
      continue;
    }
    try {
      const bytes = await download(result.preview, dest);
      credits.push({ file: t.file, id: result.sound.id, name: result.sound.name, author: result.sound.username, license: result.sound.license, duration: result.sound.duration, bytes });
      console.log(`  OK id=${result.sound.id} "${result.sound.name}" by ${result.sound.username} license=${result.sound.license} bytes=${bytes}`);
    } catch (e) {
      console.log(`  DOWNLOAD FAILED ${t.file}: ${e.message}`);
      credits.push({ file: t.file, id: result.sound.id, name: result.sound.name, author: result.sound.username, license: result.sound.license, error: e.message });
    }
  }

  let md = '# Audio Credits\n\nFreesound API v2 search results and authors for the retro sci-fi SFX pack.\n\n';
  md += '| File | Freesound track ID | Author | License | Duration (s) |\n';
  md += '| --- | --- | --- | --- | --- |\n';
  for (const c of credits) {
    md += `| ${c.file} | ${c.id ?? 'TBD'} | ${c.author ?? 'TBD'} | ${c.license ?? 'TBD'} | ${c.duration ?? 'TBD'} |\n`;
  }
  fs.writeFileSync(CREDITS_PATH, md);
  console.log('CREDITS.md updated');
}

main().catch((e) => { console.error(e); process.exit(1); });