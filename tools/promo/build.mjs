// გარდარის სარეკლამო ვიდეო თავიდან ბოლომდე: node tools/promo/build.mjs   (სჭირდება ffmpeg და playwright; დაახლოებით 5 წუთი)
// საიტის მისამართი ბოლო კადრზე: film.js, SITE = '...'. შედეგი: out/gardari.mp4 (მუსიკით) და out/gardari-effects.mp4 (მხოლოდ ხმაურით, TikTok-ის მუსიკისთვის).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url)), out = f => path.join(HERE, 'out', f);
const run = (cmd, ...args) => { const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: HERE }); if (r.status !== 0) process.exit(r.status || 1); };
const ff = (...args) => run('ffmpeg', '-y', '-loglevel', 'error', ...args);
if (!existsSync(out('cap/done'))) run('node', 'capture.mjs'); // საიტის ნამდვილი ეკრანი ტელეფონისთვის; საიტი თუ შეიცვალა, out/cap წაშალეთ
if (!process.argv.includes('--sound')) { // --sound: მხოლოდ ხმა იცვლება, სურათი იგივე რჩება
  if (!process.argv.includes('--encode')) run('node', 'render.mjs'); // --encode: კადრები უკვე გადაღებულია (out/frames.mkv)
  ff('-i', out('frames.mkv'), '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-maxrate', '16M', '-bufsize', '24M', '-profile:v', 'high', '-g', '240', // დაახლოებით 30 მბ: თვალით განსხვავება არ ჩანს და ადვილად იგზავნება
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out('video.mp4'));
}
run('node', 'sound.mjs');

// ხმის სიმაღლე ტელეფონისთვის: დაახლოებით -14 LUFS, პიკი -1 დეციბელზე დაბლა
const loud = db => `volume=${db}dB,aresample=192000,alimiter=limit=0.84:attack=2:release=80:level=disabled,aresample=48000[a]`;
const mux = (name, wavs, filter) => ff('-i', out('video.mp4'), ...wavs.flatMap(w => ['-i', out(w)]), '-filter_complex', filter, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out(name));
mux('gardari.mp4', ['music.wav', 'sfx.wav'], `[1:a][2:a]amix=inputs=2:weights=1 1.78:normalize=0,${loud(1.5)}`);
mux('gardari-effects.mp4', ['sfx.wav'], `[1:a]${loud(9)}`);
