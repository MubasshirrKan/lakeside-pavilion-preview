// End-to-end Voice Live probe with AUDIO input: streams a pcm16 24 kHz mono file as the
// caller's speech, lets server VAD end the turn, and logs transcript + response timings.
// Also exercises mid-call voice switching on the first Bengali transcript delta.
//   node server/scripts/voicelive-audio-probe.mjs --audio in.pcm [--voice en-US-Ava:DragonHDLatestNeural] [--switch bn-BD-NabanitaNeural] [--save out.pcm]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const here = path.dirname(fileURLToPath(import.meta.url));
for (const raw of fs.readFileSync(path.join(here, '..', '.env'), 'utf8').split(/\r?\n/)) {
  const line = raw.trim(); if (!line || line.startsWith('#')) continue;
  const eq = line.indexOf('='); if (eq < 1) continue;
  const k = line.slice(0, eq).trim(); let v = line.slice(eq + 1).trim();
  const q = v.match(/^(['"])(.*)\1$/); if (q) v = q[2];
  if (!(k in process.env)) process.env[k] = v;
}
const key = process.env.AZURE_OPENAI_KEY, endpoint = process.env.AZURE_OPENAI_ENDPOINT;
if (!key || !endpoint) { console.error('env missing'); process.exit(2); }
const args = Object.fromEntries(process.argv.slice(2).reduce((a, s, i, arr) => { if (s.startsWith('--')) a.push([s.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']); return a; }, []));
if (!args.audio) { console.error('--audio file.pcm required'); process.exit(2); }
const resource = new URL(endpoint).host.split('.')[0];
const url = `wss://${args.host || `${resource}.services.ai.azure.com`}/voice-live/realtime?api-version=${args['api-version'] || '2025-10-01'}&model=${args.model || 'gpt-realtime'}`;
const voice = args.voice || 'en-US-Ava:DragonHDLatestNeural';
const switchTo = args.switch || 'bn-BD-NabanitaNeural';
const audio = fs.readFileSync(args.audio);
console.log(`[probe] ${url} voice=${voice} audio=${audio.length}B (~${(audio.length / 48000).toFixed(1)}s)`);
const t0 = Date.now(); const since = () => `${Date.now() - t0}ms`;
let audioBytes = 0, firstAudio = null, transcript = '', userText = '', switched = false, speechStopped = null, responseCreated = null;
const pcm = [];
const ws = new WebSocket(url, { headers: { 'api-key': key } });
const timer = setTimeout(() => { console.log(`[probe] timeout; audioBytes=${audioBytes}`); ws.terminate(); process.exit(audioBytes ? 0 : 1); }, 40_000);
ws.on('unexpected-response', (_r, res) => { let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => { console.log(`[probe] HTTP ${res.statusCode}`, b.slice(0, 300)); process.exit(1); }); });
ws.on('error', (e) => console.log('[probe] ws error', e.message));
ws.on('close', (c, r) => { console.log(`[probe] closed ${c} ${r}`); clearTimeout(timer); process.exit(audioBytes ? 0 : 1); });
ws.on('open', () => {
  ws.send(JSON.stringify({ type: 'session.update', session: {
    modalities: ['text', 'audio'],
    instructions: 'You are a warm, concise Dhaka call-centre adviser for Lakeside Pavilion. Reply in the language the caller speaks, in one or two short sentences.',
    voice: { name: voice, type: 'azure-standard', temperature: 0.8 },
    input_audio_format: 'pcm16', output_audio_format: 'pcm16', input_audio_sampling_rate: 24000,
    turn_detection: { type: args.vad === 'semantic' ? 'azure_semantic_vad' : 'server_vad', threshold: 0.5, prefix_padding_ms: 300, silence_duration_ms: 600 },
    input_audio_noise_reduction: { type: 'azure_deep_noise_suppression' },
    input_audio_echo_cancellation: { type: 'server_echo_cancellation' },
    input_audio_transcription: { model: args.stt || 'gpt-4o-transcribe' },
  } }));
});
async function streamAudio() {
  // 100 ms chunks (4800 bytes) in real time, then 1 s of silence so VAD closes the turn.
  const chunk = 4800;
  for (let off = 0; off < audio.length; off += chunk) {
    ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: audio.subarray(off, off + chunk).toString('base64') }));
    await new Promise((r) => setTimeout(r, 100));
  }
  const silence = Buffer.alloc(chunk).toString('base64');
  for (let i = 0; i < 12; i++) { ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: silence })); await new Promise((r) => setTimeout(r, 100)); }
  console.log(`[probe] audio streamed ${since()}`);
}
ws.on('message', (data) => {
  let ev; try { ev = JSON.parse(data.toString()); } catch { return; }
  const t = ev.type;
  if (t === 'response.audio.delta') { const b = Buffer.from(ev.delta, 'base64'); audioBytes += b.length; if (args.save) pcm.push(b); if (!firstAudio) { firstAudio = since(); console.log(`[probe] first audio delta ${firstAudio}`); } return; }
  if (t === 'response.audio_transcript.delta') { transcript += ev.delta; return; }
  if (t === 'error') { console.log(`[probe] ERROR ${since()}`, JSON.stringify(ev.error).slice(0, 400)); return; }
  if (t === 'conversation.item.input_audio_transcription.delta') {
    userText += ev.delta;
    if (!switched && /[ঀ-৿]/.test(userText) && switchTo !== voice) {
      switched = true;
      ws.send(JSON.stringify({ type: 'session.update', session: { voice: { name: switchTo, type: 'azure-standard' } } }));
      console.log(`[probe] ${since()} first Bengali transcript delta -> session.update voice=${switchTo}`);
    }
    return;
  }
  console.log(`[probe] ${since()} ${t}${t === 'session.updated' ? ' voice=' + ev.session?.voice?.name : ''}${t === 'conversation.item.input_audio_transcription.completed' ? ' "' + ev.transcript + '"' : ''}`);
  if (t === 'session.updated' && !speechStopped && !responseCreated && !ws._streaming) { ws._streaming = true; streamAudio(); }
  if (t === 'input_audio_buffer.speech_stopped') speechStopped = Date.now();
  if (t === 'response.created') responseCreated = Date.now();
  if (t === 'response.done') {
    console.log(`[probe] DONE ${since()} status=${ev.response?.status} audioBytes=${audioBytes} (~${(audioBytes / 48000).toFixed(1)}s)\n[probe] user: ${userText}\n[probe] assistant: ${transcript}\n[probe] speech_stopped->response.created ${responseCreated && speechStopped ? responseCreated - speechStopped : '?'}ms, ->first audio ${firstAudio && speechStopped ? parseInt(firstAudio) - (speechStopped - t0) : '?'}ms`);
    if (args.save && pcm.length) fs.writeFileSync(args.save, Buffer.concat(pcm));
    ws.close();
  }
});
