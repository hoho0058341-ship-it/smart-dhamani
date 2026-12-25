import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const frameDir = '.playwright-cli/promo-assets/hd-frames';
const outMp4 = '.aistudio/artifacts/computer_use/smart-dhamani-promo.mp4';
const masterAudio = '.playwright-cli/promo-assets/audio-master/master-audio.m4a';

// Exact start/end timestamps matching promo-reel.html SUBS and master-audio.m4a
const segments = [
  { file: 'f00.png', start: 0.00, end: 0.60 },
  { file: 'f01.png', start: 0.60, end: 5.50 },
  { file: 'f02.png', start: 5.50, end: 10.53 },
  { file: 'f03.png', start: 10.53, end: 14.90 },
  { file: 'f04.png', start: 14.90, end: 21.40 },
  { file: 'f05.png', start: 21.40, end: 26.31 },
  { file: 'f06.png', start: 26.31, end: 30.00 },
  { file: 'f07.png', start: 30.00, end: 35.80 },
  { file: 'f08.png', start: 35.80, end: 43.69 },
  { file: 'f09.png', start: 43.69, end: 48.00 },
  { file: 'f10.png', start: 48.00, end: 51.60 },
  { file: 'f11.png', start: 51.60, end: 57.78 },
  { file: 'f12.png', start: 57.78, end: 64.90 },
  { file: 'f13.png', start: 64.90, end: 73.53 },
  { file: 'f14.png', start: 73.53, end: 76.70 },
  { file: 'f15.png', start: 76.70, end: 80.10 },
  { file: 'f16.png', start: 80.10, end: 81.75 },
];

const FADE = 0.35;
const TOTAL = 81.75;

const args = ['-y', '-v', 'error'];

// Add each image looped cleanly slightly longer than its slot to cover xfade overlap
for (let i = 0; i < segments.length; i++) {
  const seg = segments[i];
  const dur = seg.end - seg.start + (i < segments.length - 1 ? FADE : 0.25);
  args.push('-loop', '1', '-t', dur.toFixed(3), '-i', `${frameDir}/${seg.file}`);
}
args.push('-i', masterAudio);

const filters = [];

// Normalize each stream to crisp 1280x720 25fps yuv420p with subtle cinematic Ken Burns push-in
for (let i = 0; i < segments.length; i++) {
  const seg = segments[i];
  const dur = seg.end - seg.start + (i < segments.length - 1 ? FADE : 0.25);
  const frames = Math.ceil(dur * 25);
  // Alternate super gentle zoom-in / gentle settle so it feels alive without blurring Arabic text
  const zoomExpr = i % 2 === 0
    ? `min(zoom+0.00022,1.028)`
    : `if(eq(on,1),1.024,max(zoom-0.0002,1.0))`;
  filters.push(
    `[${i}:v]scale=1280:720,zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1280x720:fps=25,trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v${i}]`
  );
}

// Chain xfade transitions cleanly at the EXACT timestamp boundaries
let prev = 'v0';
for (let i = 1; i < segments.length; i++) {
  const outLabel = i === segments.length - 1 ? 'vxf' : `x${i}`;
  const offset = segments[i].start - FADE;
  const trans = [3, 6, 9, 11, 12, 14].includes(i) ? 'smoothleft' : 'fade';
  filters.push(
    `[${prev}][v${i}]xfade=transition=${trans}:duration=${FADE}:offset=${offset.toFixed(3)}[${outLabel}]`
  );
  prev = outLabel;
}

// Final gentle fade in from dark emerald (0.45s) and fade out (1.1s)
filters.push(
  `[vxf]fade=t=in:st=0:d=0.45:color=#062417,fade=t=out:st=${(TOTAL - 1.1).toFixed(3)}:d=1.1:color=#062417,format=yuv420p[vout]`
);

args.push(
  '-filter_complex',
  filters.join(';'),
  '-map',
  '[vout]',
  '-map',
  `${segments.length}:a`,
  '-c:v',
  'libx264',
  '-preset',
  'medium',
  '-crf',
  '20',
  '-pix_fmt',
  'yuv420p',
  '-r',
  '25',
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-t',
  TOTAL.toFixed(3),
  '-movflags',
  '+faststart',
  outMp4
);

console.log('Encoding HD 1280x720 promo MP4 with ffmpeg...');
execFileSync('ffmpeg', args, { stdio: 'inherit' });
console.log('DONE:', outMp4);
