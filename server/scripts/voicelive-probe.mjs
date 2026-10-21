// Probe Azure Voice Live on the aif-neogpt resource: open the WebSocket with the
// api-key from server/.env (never printed), configure an Azure neural voice, send a
// short text turn and count audio deltas. Usage:
//   node server/scripts/voicelive-probe.mjs [--host H] [--api-version V] [--model M] [--voice NAME] [--text "..."] [--save out.pcm] [--vad semantic] [--stt azure-speech]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const here = path.dirname(fileURLToPath(import.meta.url));
for (const raw of fs.readFileSync(path.join(here, '..', '.env'), 'utf8').split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith('#')) continue;
  const eq = line.indexOf('=');
  if (eq < 1) continue;
  const k = line.slice(0, eq).trim();
  let v = line.slice(eq + 1).trim();
  const q = v.match(/^(['"])(.*)\1$/);
  if (q) v = q[2];
  if (!(k in process.env)) process.env[k] = v;
}
const key = process.env.AZURE_OPENAI_KEY;
const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
if (!key || !endpoint) { console.error('AZURE_OPENAI_ENDPOINT / AZURE_OPENAI_KEY missing'); process.exit(2); }

const args = Object.fromEntries(process.argv.slice(2).reduce((a, s, i, arr) => { if (s.startsWith('--')) a.push([s.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']); return a; }, []));
const resource = new URL(endpoint).host.split('.')[0];
const host = args.host || `${resource}.services.ai.azure.com`;
const apiVersion = args['api-version'] || '2025-10-01';
const model = args.model || 'gpt-realtime';
const voice = args.voice || 'bn-BD-NabanitaNeural';
const text = args.text || 'আপনি কি আমাকে লেকসাইড প্যাভিলিয়ন সম্পর্কে এক লাইনে বলতে পারেন?';
const url = `wss://${host}/voice-live/realtime?api-version=${encodeURIComponent(apiVersion)}&model=${encodeURIComponent(model)}`;
console.log(`[probe] ${url}  voice=${voice}`);

const t0 = Date.now();
const since = () => `${Date.now() - t0}ms`;
const ws = new WebSocket(url, { headers: { 'api-key': key } });
const timer = setTimeout(() => { console.log(`[probe] timeout after 25s; audioBytes=${audioBytes}`); ws.terminate(); process.exit(audioBytes ? 0 : 1); }, 25_000);
let audioBytes = 0, deltas = 0, firstAudio = null, transcript = '';
const pcm = [];

ws.on('unexpected-response', (_req, res) => {
  let body = '';
  res.on('data', (c) => (body += c));
  res.on('end', () => { console.log(`[probe] HTTP ${res.statusCode} ${res.statusMessage}`, body.slice(0, 400)); process.exit(1); });
});
ws.on('error', (e) => { console.log('[probe] ws error', e.message); });
ws.on('close', (code, reason) => { console.log(`[probe] closed ${code} ${reason}`); clearTimeout(timer); process.exit(audioBytes ? 0 : 1); });
ws.on('open', () => {
  console.log(`[probe] open ${since()}`);
  ws.send(JSON.stringify({
    type: 'session.update',
    session: {
      modalities: ['text', 'audio'],
      instructions: 'You are a warm, concise Dhaka call-centre adviser for Lakeside Pavilion. Reply in the language of the user in one or two short sentences.',
      voice: { name: voice, type: 'azure-standard', temperature: 0.8 },
      input_audio_format: 'pcm16',
      output_audio_format: 'pcm16',
      input_audio_sampling_rate: 24000,
      turn_detection: args.vad === 'semantic'
        ? { type: 'azure_semantic_vad', threshold: 0.3, prefix_padding_ms: 200, silence_duration_ms: 200, remove_filler_words: false }
        : { type: 'server_vad', threshold: 0.5, prefix_padding_ms: 300, silence_duration_ms: 500 },
      input_audio_noise_reduction: { type: 'azure_deep_noise_suppression' },
      input_audio_echo_cancellation: { type: 'server_echo_cancellation' },
      input_audio_transcription: { model: args.stt || 'gpt-4o-transcribe' },
    },
  }));
});
ws.on('message', (data) => {
  let ev; try { ev = JSON.parse(data.toString()); } catch { return; }
  const t = ev.type;
  if (t === 'response.audio.delta' || t === 'response.output_audio.delta') {
    const buf = Buffer.from(ev.delta, 'base64');
    audioBytes += buf.length; deltas++;
    if (!firstAudio) { firstAudio = since(); console.log(`[probe] first audio delta at ${firstAudio}`); }
    if (args.save) pcm.push(buf);
    return;
  }
  if (t === 'response.audio_transcript.delta' || t === 'response.output_audio_transcript.delta') { transcript += ev.delta; return; }
  if (t === 'error') { console.log(`[probe] ERROR ${since()}`, JSON.stringify(ev.error || ev).slice(0, 500)); return; }
  console.log(`[probe] ${since()} ${t}${t === 'session.created' || t === 'session.updated' ? ' ' + JSON.stringify({ model: ev.session?.model, voice: ev.session?.voice, td: ev.session?.turn_detection?.type, stt: ev.session?.input_audio_transcription, out: ev.session?.output_audio_format }) : ''}`);
  if (t === 'session.updated') {
    ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } }));
    ws.send(JSON.stringify({ type: 'response.create' }));
    console.log(`[probe] sent text turn ${since()}`);
  }
  if (t === 'response.created' && args['switch-on-created']) { ws.send(JSON.stringify({ type: 'session.update', session: { voice: { name: args['switch-on-created'], type: 'azure-standard' } } })); console.log(`[probe] ${since()} sent voice switch during response -> ${args['switch-on-created']}`); }
  if (t === 'response.done') {
    console.log(`[probe] DONE ${since()} status=${ev.response?.status} deltas=${deltas} audioBytes=${audioBytes} (~${(audioBytes / 48000).toFixed(1)}s @24k pcm16)\n[probe] transcript: ${transcript}`);
    if (ev.response?.status_details) console.log('[probe] status_details', JSON.stringify(ev.response.status_details).slice(0, 400));
    if (args.save && pcm.length) { fs.writeFileSync(args.save, Buffer.concat(pcm)); console.log(`[probe] saved ${args.save}`); }
    ws.close();
  }
});
