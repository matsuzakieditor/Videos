import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const FPS = 30;
const CHUNK_DIR = 'out/chunks';
const SFX_DIR = path.resolve(process.cwd(), '..', 'sfx');
const MUSIC_SOURCE = path.resolve(process.cwd(), '..', 'music', 'music_SaveInta.mp4');
const BGM_PATH = 'assets/bgm.wav';
const SFX_EVENTS_PATH = 'sfx_events.json';
const RAW_VIDEO = 'out/raw_render.mp4';
const FINAL_VIDEO = 'out/final_why_story_short.mp4';
const GITHUB_HF_REPO = process.env.HYPERFRAMES_GITHUB_REPO || 'https://github.com/heygen-com/hyperframes.git';

const ONLY_NEXT = process.argv.includes('--only-next-chunk');
const AUDIO_ONLY = process.argv.includes('--audio-only');

// Google AI Studio cloud has 10 CPU cores: default to 6-8 parallel workers (never lock to 1!)
const CPU_CORES = os.cpus().length || 1;
const FREE_GB = os.freemem() / (1024 ** 3);
const AUTO_WORKERS = Math.max(
  1,
  Math.min(8, Math.min(Math.max(1, CPU_CORES - 2), Math.floor(FREE_GB / 1.1) || 6))
);
const WORKERS = Number(process.env.WORKERS || AUTO_WORKERS);
const CHUNK_SEC = Number(process.env.CHUNK_SEC || 12);

function runOrThrow(cmd, args, label, opts = {}) {
  console.log(`\n[pipeline] ${label}...`);
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    env: process.env,
    ...opts,
  });
  if (res.status !== 0) {
    throw new Error(`${label} failed with exit code ${res.status}`);
  }
}

function commandWorks(cmd, args = ['--version']) {
  const res = spawnSync(cmd, args, { encoding: 'utf-8', env: process.env });
  return res.status === 0;
}

function findBinInRepo(repoDir) {
  if (!repoDir || !fs.existsSync(repoDir)) return null;
  const candidateFiles = [
    path.join(repoDir, 'dist', 'cli.js'),
    path.join(repoDir, 'dist', 'index.js'),
    path.join(repoDir, 'bin', 'hyperframes.js'),
    path.join(repoDir, 'bin', 'cli.js'),
    path.join(repoDir, 'packages', 'cli', 'dist', 'index.js'),
    path.join(repoDir, 'packages', 'cli', 'dist', 'cli.js'),
    path.join(repoDir, 'packages', 'hyperframes', 'dist', 'cli.js'),
  ];
  // Check package.json "bin" field too
  const pkgPath = path.join(repoDir, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      if (typeof pkg.bin === 'string') {
        candidateFiles.unshift(path.resolve(repoDir, pkg.bin));
      } else if (pkg.bin && typeof pkg.bin === 'object') {
        for (const rel of Object.values(pkg.bin)) {
          if (typeof rel === 'string') candidateFiles.unshift(path.resolve(repoDir, rel));
        }
      }
    } catch {}
  }
  for (const file of candidateFiles) {
    if (fs.existsSync(file)) return file;
  }
  return null;
}

function resolveHyperframesRunner() {
  // 1. Explicit CLI path from environment
  if (process.env.HYPERFRAMES_CLI && fs.existsSync(process.env.HYPERFRAMES_CLI)) {
    console.log(`[hyperframes] Usando HYPERFRAMES_CLI: ${process.env.HYPERFRAMES_CLI}`);
    return { cmd: 'node', prefix: [process.env.HYPERFRAMES_CLI] };
  }

  // 2. Connected / cloned GitHub HyperFrames repository in workspace
  const repoCandidates = [
    process.env.HYPERFRAMES_DIR,
    path.resolve(process.cwd(), 'hyperframes'),
    path.resolve(process.cwd(), '..', 'hyperframes'),
    path.resolve(process.cwd(), '..', '..', 'hyperframes'),
    '/workspace/hyperframes',
    '/tmp/hyperframes-github',
  ].filter(Boolean);

  for (const dir of repoCandidates) {
    const binFile = findBinInRepo(dir);
    if (binFile) {
      console.log(`[hyperframes] Usando CLI do repositorio GitHub encontrado em: ${dir}`);
      return { cmd: 'node', prefix: [binFile] };
    }
  }

  // 3. Global/workspace `hyperframes` binary (installed directly from GitHub repo)
  if (commandWorks('hyperframes', ['--version'])) {
    console.log('[hyperframes] Usando binario global `hyperframes` ja instalado no ambiente.');
    return { cmd: 'hyperframes', prefix: [] };
  }

  // 4. Fallback: invoke directly from GitHub repository via npx (NEVER pin broken 0.10.10)
  console.log(`[hyperframes] Executando diretamente do GitHub: ${GITHUB_HF_REPO}`);
  return { cmd: 'npx', prefix: ['--yes', `github:heygen-com/hyperframes`] };
}

function findVoiceover() {
  const candidates = [
    'assets/voiceover.mp3',
    'assets/voiceover.wav',
    'assets/voiceover.m4a',
    'assets/voiceover.ogg',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  if (fs.existsSync('assets')) {
    const found = fs.readdirSync('assets').find((f) => /\.(mp3|wav|m4a|ogg)$/i.test(f) && f.toLowerCase() !== 'bgm.wav');
    if (found) return path.join('assets', found);
  }
  throw new Error('Arquivo de narracao nao encontrado em assets/ (ex: assets/voiceover.mp3).');
}

function probeDuration(file) {
  const res = spawnSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', file,
  ], { encoding: 'utf-8', env: process.env });
  return parseFloat((res.stdout || '').trim());
}

function isChunkValid(file, expectedDur) {
  if (!fs.existsSync(file) || fs.statSync(file).size < 1024) return false;
  try {
    const dur = probeDuration(file);
    return Number.isFinite(dur) && Math.abs(dur - expectedDur) <= 0.30;
  } catch {
    return false;
  }
}

fs.mkdirSync(CHUNK_DIR, { recursive: true });
fs.mkdirSync('assets', { recursive: true });

const VOICEOVER = findVoiceover();
const totalDur = probeDuration(VOICEOVER);
if (!Number.isFinite(totalDur) || totalDur <= 0) {
  throw new Error(`Nao foi possivel ler a duracao do audio: ${VOICEOVER}`);
}

console.log(`[AI Studio Cloud] CPU cores: ${CPU_CORES} | Free RAM: ${FREE_GB.toFixed(1)} GB | Workers: ${WORKERS} | Chunk: ${CHUNK_SEC}s`);

if (!AUDIO_ONLY) {
  const hf = resolveHyperframesRunner();
  const chunks = [];
  let idx = 0;
  for (let start = 0; start < totalDur - 0.02; start += CHUNK_SEC) {
    const end = Math.min(totalDur, start + CHUNK_SEC);
    chunks.push({
      idx,
      start: Number(start.toFixed(3)),
      end: Number(end.toFixed(3)),
      dur: Number((end - start).toFixed(3)),
      file: path.join(CHUNK_DIR, `chunk_${String(idx).padStart(3, '0')}.mp4`),
    });
    idx++;
  }

  console.log(`Total audio (${VOICEOVER}): ${totalDur.toFixed(2)}s | Chunks: ${chunks.length} (${CHUNK_SEC}s each) | Workers: ${WORKERS}`);

  for (const c of chunks) {
    if (isChunkValid(c.file, c.dur)) {
      console.log(`[SKIP] ${c.file} already valid.`);
      continue;
    }
    const t0 = Date.now();
    runOrThrow(hf.cmd, [
      ...hf.prefix,
      'render',
      '--fps', String(FPS),
      '--quality', 'high',
      '--workers', String(WORKERS),
      '--start', String(c.start),
      '--end', String(c.end),
      '--output', c.file,
    ], `Render ${c.file} (${c.start}s -> ${c.end}s) [${WORKERS} workers]`);
    console.log(`[DONE] ${c.file} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    if (ONLY_NEXT) process.exit(0);
  }

  const listPath = path.join(CHUNK_DIR, 'list.txt');
  fs.writeFileSync(
    listPath,
    chunks.map((c) => `file '${path.resolve(c.file).replace(/'/g, "'\\''")}'`).join('\n')
  );

  runOrThrow('ffmpeg', [
    '-y', '-f', 'concat', '-safe', '0', '-i', listPath,
    '-c', 'copy', RAW_VIDEO,
  ], 'Lossless chunk concat');
}

// Auto-extract BGM if missing and ../music/music_SaveInta.mp4 exists
if (!fs.existsSync(BGM_PATH) && fs.existsSync(MUSIC_SOURCE)) {
  runOrThrow('ffmpeg', [
    '-y', '-i', MUSIC_SOURCE, '-vn', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', BGM_PATH,
  ], 'Auto-extract BGM from ../music/music_SaveInta.mp4');
}

const hasBgm = fs.existsSync(BGM_PATH);
const events = fs.existsSync(SFX_EVENTS_PATH)
  ? JSON.parse(fs.readFileSync(SFX_EVENTS_PATH, 'utf-8'))
  : [];
const validEvents = events.filter((e) =>
  fs.existsSync(path.join(SFX_DIR, `${e.sfx}.wav`)) && Number.isFinite(e.time) && e.time >= 0
);

const args = ['-y', '-i', RAW_VIDEO, '-i', VOICEOVER];
let nextIdx = 2;
let bgmIdx = -1;
if (hasBgm) {
  args.push('-i', BGM_PATH);
  bgmIdx = nextIdx++;
}

const filterParts = [];
const sfxLabels = [];

validEvents.forEach((ev, idx) => {
  const inIdx = nextIdx++;
  args.push('-i', path.join(SFX_DIR, `${ev.sfx}.wav`));
  const delayMs = Math.round(ev.time * 1000);
  const volDb = Math.min(-30, (ev.volumeDb ?? -22) - 12);
  filterParts.push(
    `[${inIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,` +
    `lowpass=f=3800,volume=${volDb}dB,adelay=${delayMs}|${delayMs}[s${idx}]`
  );
  sfxLabels.push(`[s${idx}]`);
});

const fadeOutStart = Math.max(0, totalDur - 2.5).toFixed(2);
filterParts.push(
  `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,loudnorm=I=-16:TP=-1.5:LRA=11[vo]`
);

const mixInputs = ['[vo]'];
if (hasBgm) {
  filterParts.push(
    `[${bgmIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,` +
    `loudnorm=I=-25:TP=-2.0:LRA=11,afade=t=in:st=0:d=0.8,afade=t=out:st=${fadeOutStart}:d=2.5[bgm]`
  );
  mixInputs.push('[bgm]');
}

if (sfxLabels.length > 0) {
  filterParts.push(
    `${sfxLabels.join('')}amix=inputs=${sfxLabels.length}:duration=longest:dropout_transition=0:normalize=0,` +
    `alimiter=limit=0.0625:attack=3:release=40[sfxbus]`
  );
  mixInputs.push('[sfxbus]');
}

if (mixInputs.length > 1) {
  filterParts.push(
    `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0,` +
    `alimiter=limit=0.95:attack=3:release=40[aout]`
  );
} else {
  filterParts.push(`[vo]alimiter=limit=0.95:attack=3:release=40[aout]`);
}

const scriptPath = path.join('out', 'audio_mix_filter.txt');
fs.writeFileSync(scriptPath, filterParts.join(';\n'), 'utf8');

args.push(
  '-/filter_complex', scriptPath,
  '-map', '0:v:0', '-map', '[aout]',
  '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
  '-movflags', '+faststart', '-shortest', FINAL_VIDEO
);

runOrThrow('ffmpeg', args, `Mix VO${hasBgm ? ' + BGM' : ''} + ${validEvents.length} SFX -> ${FINAL_VIDEO}`);
console.log(`\n[pipeline] PRONTO! Video final salvo em: ${path.resolve(FINAL_VIDEO)}`);
