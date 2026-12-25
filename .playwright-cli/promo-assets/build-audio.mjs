import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const audioDir = '.playwright-cli/promo-assets/audio-clean';
const workDir = '.playwright-cli/promo-assets/audio-master';
fs.mkdirSync(workDir, { recursive: true });

const TEMPO = 1.08;
const INTRO_LEAD = 0.6;
const GAP = 0.45;
const OUTRO_TAIL = 2.0;

const captions = [
  'في زحمة الحياة اليومية، ضماناتك تستاهل اللي يحميها ويحفظ حقوقك. عشان كذا جيناك بتطبيق ضماني الذكي.',
  'تطبيق واحد ذكي يجمع لك كل ضماناتك في مكان واحد. من خلال لوحة تحكم واضحة، تعرف كم ضمان عندك نشط، وكم واحد قرب ينتهي، وكم ضمان منتهي يحتاج مراجعة، مع إجمالي قيمة مشترياتك بالريال.',
  'وداعاً للفواتير الورقية المبعثرة. صوّر الفاتورة أو امسح الباركود مباشرة من جوالك، والتطبيق يحفظ الضمان تلقائياً. ويدعم قراءة فواتير هيئة الزكاة والضريبة والجمارك عبر رمز ZATCA، حتى بدون اتصال بالإنترنت.',
  'ما عاد تفوتك مهلة استبدال أو صيانة. التطبيق ينبهك قبل انتهاء الضمان بوقت كافي. وإذا واجهت مشكلة مع المتجر أو الوكيل، تقدر تنشئ مطالبة رسمية بضغطة زر، جاهزة للإرسال.',
  'وفي قسم اعرف حقك، تلقى ملخصاً مبسطاً لأهم حقوقك وفق أنظمة وزارة التجارة السعودية، مثل سياسة الاستبدال والاسترجاع خلال سبعة أيام، وشروط الضمان والصيانة والإصلاح.',
  'ضماني الذكي... ضمانك في جيبك. احمِ حقك كمستهلك، وحمّل التطبيق الحين.',
];

// 1. Apply gentle tempo + resample to 44.1kHz mono WAV and measure durations
const sceneTimeline = [];
let cursor = INTRO_LEAD;

for (let i = 1; i <= 6; i++) {
  const src = `${audioDir}/seg${i}.wav`;
  const dst = `${workDir}/seg${i}-norm.wav`;
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-i',
    src,
    '-af',
    `atempo=${TEMPO},aresample=44100,highpass=f=80,acompressor=threshold=-20dB:ratio=2.5:attack=10:release=120,afade=t=in:st=0:d=0.06`,
    '-ac',
    '1',
    dst,
  ]);
  const durStr = execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    dst,
  ])
    .toString()
    .trim();
  const dur = parseFloat(durStr);
  const start = i === 1 ? 0 : sceneTimeline[i - 2].sceneEnd;
  const voiceStart = cursor;
  const voiceEnd = voiceStart + dur;
  const sceneEnd = i === 6 ? voiceEnd + OUTRO_TAIL : voiceEnd + GAP;
  sceneTimeline.push({
    id: i,
    sceneStart: Number(start.toFixed(3)),
    voiceStart: Number(voiceStart.toFixed(3)),
    voiceEnd: Number(voiceEnd.toFixed(3)),
    sceneEnd: Number(sceneEnd.toFixed(3)),
    voiceDuration: Number(dur.toFixed(3)),
    text: captions[i - 1],
    wav: dst,
  });
  cursor = sceneEnd;
}

const totalDuration = sceneTimeline[sceneTimeline.length - 1].sceneEnd;
console.log('Total duration:', totalDuration.toFixed(2), 's');
console.log(sceneTimeline);

// 2. Synthesize a calm, warm stereo ambient music bed (44.1kHz, 16-bit WAV)
const sampleRate = 44100;
const totalSamples = Math.ceil(totalDuration * sampleRate);
const musicBuf = Buffer.alloc(44 + totalSamples * 4);

// WAV header
musicBuf.write('RIFF', 0);
musicBuf.writeUInt32LE(36 + totalSamples * 4, 4);
musicBuf.write('WAVE', 8);
musicBuf.write('fmt ', 12);
musicBuf.writeUInt32LE(16, 16);
musicBuf.writeUInt16LE(1, 20);
musicBuf.writeUInt16LE(2, 22);
musicBuf.writeUInt32LE(sampleRate, 24);
musicBuf.writeUInt32LE(sampleRate * 4, 28);
musicBuf.writeUInt16LE(4, 32);
musicBuf.writeUInt16LE(16, 34);
musicBuf.write('data', 36);
musicBuf.writeUInt32LE(totalSamples * 4, 40);

// Warm uplifting chord progression in F major (frequencies in Hz)
const chords = [
  [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
  [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9
  [116.54, 174.61, 220.0, 293.66, 349.23], // Bbmaj7
  [130.81, 196.0, 261.63, 329.63, 392.0], // Cadd9
];
const chordLen = 6.0;

// Soft transition bell/chime times
const chimeTimes = sceneTimeline.map((s) => s.sceneStart + 0.08);
const chimeNotes = [523.25, 587.33, 659.25, 523.25, 698.46, 783.99];

for (let n = 0; n < totalSamples; n++) {
  const t = n / sampleRate;
  const chordIdx = Math.floor(t / chordLen) % chords.length;
  const nextIdx = (chordIdx + 1) % chords.length;
  const localT = t % chordLen;
  const blend = localT > chordLen - 1.5 ? (localT - (chordLen - 1.5)) / 1.5 : 0;
  const wNext = 0.5 - 0.5 * Math.cos(blend * Math.PI);
  const wCurr = 1 - wNext;

  let padL = 0;
  let padR = 0;
  for (let c = 0; c < 5; c++) {
    const f1 = chords[chordIdx][c];
    const f2 = chords[nextIdx][c];
    const amp = c === 0 ? 0.24 : 0.14;
    const detune = (c - 2) * 0.18;
    const s1L = Math.sin(2 * Math.PI * (f1 - detune) * t) + 0.18 * Math.sin(4 * Math.PI * f1 * t);
    const s1R = Math.sin(2 * Math.PI * (f1 + detune) * t) + 0.18 * Math.sin(4 * Math.PI * f1 * t);
    const s2L = Math.sin(2 * Math.PI * (f2 - detune) * t) + 0.18 * Math.sin(4 * Math.PI * f2 * t);
    const s2R = Math.sin(2 * Math.PI * (f2 + detune) * t) + 0.18 * Math.sin(4 * Math.PI * f2 * t);
    padL += amp * (wCurr * s1L + wNext * s2L);
    padR += amp * (wCurr * s1R + wNext * s2R);
  }

  // Gentle soft pulse every 1.5s (subtle warmth)
  const arpStep = Math.floor(t / 0.75);
  const arpT = t % 0.75;
  const arpEnv = Math.exp(-arpT * 4.5) * 0.085;
  const arpFreq = chords[chordIdx][1 + (arpStep % 4)] * 2;
  const arpSample = Math.sin(2 * Math.PI * arpFreq * arpT) * arpEnv;

  // Delicate scene transition shimmer chime
  let chime = 0;
  for (let ci = 0; ci < chimeTimes.length; ci++) {
    const dt = t - chimeTimes[ci];
    if (dt >= 0 && dt < 2.2) {
      chime += Math.sin(2 * Math.PI * chimeNotes[ci] * dt) * Math.exp(-dt * 2.8) * 0.11;
    }
  }

  // Overall fade in (1.5s) and fade out (2.2s)
  const fadeIn = Math.min(1, t / 1.5);
  const fadeOut = Math.min(1, (totalDuration - t) / 2.2);
  const env = Math.max(0, Math.min(1, fadeIn * fadeOut));

  const outL = Math.max(-0.98, Math.min(0.98, (padL * 0.36 + arpSample * 0.9 + chime) * env));
  const outR = Math.max(-0.98, Math.min(0.98, (padR * 0.36 + arpSample * 1.1 + chime) * env));
  musicBuf.writeInt16LE(Math.round(outL * 32767), 44 + n * 4);
  musicBuf.writeInt16LE(Math.round(outR * 32767), 44 + n * 4 + 2);
}

const musicPath = `${workDir}/music-bed.wav`;
fs.writeFileSync(musicPath, musicBuf);

// 3. Build voice track with exact adelay placement, then mix with 15% soft music bed
const inputs = [];
for (const s of sceneTimeline) inputs.push('-i', s.wav);
inputs.push('-i', musicPath);

const delays = sceneTimeline
  .map((s, idx) => `[${idx}:a]adelay=${Math.round(s.voiceStart * 1000)}|${Math.round(s.voiceStart * 1000)},pan=stereo|c0=c0|c1=c0[v${idx}]`)
  .join(';');
const mixInputs = sceneTimeline.map((_, idx) => `[v${idx}]`).join('');
const filterComplex = [
  delays,
  `${mixInputs}amix=inputs=6:normalize=0:dropout_transition=0,volume=1.18,loudnorm=I=-16:TP=-1.5:LRA=9[voice]`,
  `[6:a]lowpass=f=1900,volume=0.15[bgm]`,
  `[voice][bgm]amix=inputs=2:duration=longest:normalize=0[out]`,
].join(';');

const masterAudio = `${workDir}/master-audio.m4a`;
execFileSync('ffmpeg', [
  '-y',
  '-v',
  'error',
  ...inputs,
  '-filter_complex',
  filterComplex,
  '-map',
  '[out]',
  '-t',
  String(totalDuration.toFixed(3)),
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-ar',
  '44100',
  masterAudio,
]);

// 4. Write synced SRT + timeline JSON
const toSrt = (sec) => {
  const ms = Math.round(sec * 1000);
  const h = String(Math.floor(ms / 3600000)).padStart(2, '0');
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0');
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
  const r = String(ms % 1000).padStart(3, '0');
  return `${h}:${m}:${s},${r}`;
};

const srt = sceneTimeline
  .map((s) => `${s.id}\n${toSrt(s.voiceStart)} --> ${toSrt(s.voiceEnd)}\n${s.text}\n`)
  .join('\n');

fs.writeFileSync('.aistudio/artifacts/computer_use/smart-dhamani-promo.srt', srt);
fs.writeFileSync(
  '.playwright-cli/promo-assets/timeline.json',
  JSON.stringify({ totalDuration: Number(totalDuration.toFixed(3)), scenes: sceneTimeline }, null, 2)
);

console.log('Master audio built:', masterAudio);
console.log('SRT written: .aistudio/artifacts/computer_use/smart-dhamani-promo.srt');
