// გარდარის სარეკლამო ვიდეო თავიდან ბოლომდე: node tools/promo/build.mjs   (სჭირდება ffmpeg და playwright)
// საიტის მისამართი ბოლო კადრზე: film.js, SITE = '...'. შედეგი: out/gardari.mp4 (მუსიკით) და out/gardari-effects.mp4 (მხოლოდ ხმაურით, TikTok-ის მუსიკისთვის).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url)), out = f => path.join(HERE, 'out', f);
const run = (cmd, ...args) => { const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: HERE }); if (r.status !== 0) process.exit(r.status || 1); };
const ff = (...args) => run('ffmpeg', '-y', '-loglevel', 'error', ...args);
if (!existsSync(out('cap/b-37.png'))) run('node', 'capture.mjs'); // საიტის ნამდვილი ეკრანი ტელეფონისთვის; საიტი თუ შეიცვალა, out/cap წაშალეთ
if (!process.argv.includes('--sound')) { // --sound: მხოლოდ ხმა იცვლება, სურათი იგივე რჩება
  run('node', 'render.mjs');
  ff('-i', out('frames.mkv'), '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-profile:v', 'high',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', out('video.mp4'));
}
run('node', 'sound.mjs');

// ხმის სიმაღლე ტელეფონისთვის: დაახლოებით -14 LUFS, პიკი -1 დეციბელზე დაბლა
const loud = db => `volume=${db}dB,aresample=192000,alimiter=limit=0.85:attack=1.5:release=60:level=disabled,aresample=48000[a]`;
const mux = (name, wavs, filter) => ff('-i', out('video.mp4'), ...wavs.flatMap(w => ['-i', out(w)]), '-filter_complex', filter, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out(name));
mux('gardari.mp4', ['music.wav', 'sfx.wav'], `[1:a][2:a]amix=inputs=2:weights=1 1.6:normalize=0,${loud(3)}`);
mux('gardari-effects.mp4', ['sfx.wav'], `[1:a]${loud(8)}`);
