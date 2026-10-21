// End-to-end check of the /api/voice/ws proxy (no key needed here: the server holds it).
//   node server/scripts/voice-ws-check.mjs [--port 8787] [--audio bangla.pcm] [--save reply.pcm]
// Flow: lp.start (auto language, English greeting voice) -> greeting audio -> stream a Bangla
// pcm16/24k clip as the caller -> expect transcript + voice switch to the bn-BD voice + reply audio
// -> English text turn -> expect switch back to the English voice.
import fs from 'node:fs';
import WebSocket from 'ws';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, s, i, arr) => { if (s.startsWith('--')) a.push([s.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']); return a; }, []));
const port = args.port || '8787';
const url = `ws://127.0.0.1:${port}/api/voice/ws`;
const audio = args.audio ? fs.readFileSync(args.audio) : null;
const t0 = Date.now(); const since = () => `${Date.now() - t0}ms`;
const ws = new WebSocket(url, { headers: { Origin: 'http://127.0.0.1:5173' } });
const report = { ready: null, voices: [], turns: [], errors: [] };
let phase = 'greet'; let audioBytes = 0; let firstAudio = null; let transcript = ''; let userText = ''; let speechStopped = 0;
const pcm = [];
const timer = setTimeout(() => { console.log('[check] timeout'); done(1); }, 60_000);
function done(code) { clearTimeout(timer); try { ws.close(); } catch {} console.log('[check] report', JSON.stringify(report, null, 1)); process.exit(code); }
ws.on('unexpected-response', (_r, res) => { console.log(`[check] HTTP ${res.statusCode}`); process.exit(1); });
ws.on('error', (e) => { console.log('[check] error', e.message); });
ws.on('close', (c, r) => { console.log(`[check] closed ${c} ${r}`); });
ws.on('open', () => {
  console.log(`[check] open ${since()} -> lp.start`);
  ws.send(JSON.stringify({ type: 'lp.start', language: 'auto', greetLang: 'en', context: 'public', greet: true,
    instructions: 'FACTS: Lakeside Pavilion is a fractional real-estate investment in Purbachal New Town, Dhaka. Minimum investment is ten thousand taka. Shares can be sold back after a twelve-month lock-in.',
    tools: [{ type: 'function', name: 'create_lead', description: 'Save a call-back request', parameters: { type: 'object', properties: { name: { type: 'string' }, phone: { type: 'string' } }, required: ['name', 'phone'] } }] }));
});
async function streamAudio() {
  const chunk = 4800;
  for (let off = 0; off < audio.length; off += chunk) { ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: audio.subarray(off, off + chunk).toString('base64') })); await new Promise((r) => setTimeout(r, 100)); }
  const silence = Buffer.alloc(chunk).toString('base64');
  for (let i = 0; i < 15; i++) { ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: silence })); await new Promise((r) => setTimeout(r, 100)); }
}
ws.on('message', (data) => {
  let ev; try { ev = JSON.parse(data.toString()); } catch { return; }
  const t = ev.type;
  if (t === 'response.audio.delta') { const b = Buffer.from(ev.delta, 'base64'); audioBytes += b.length; if (args.save && phase === 'bn') pcm.push(b); if (!firstAudio) { firstAudio = Date.now(); console.log(`[check] ${since()} first audio (${phase})`); } return; }
  if (t === 'response.audio_transcript.delta') { transcript += ev.delta; return; }
  if (t === 'conversation.item.input_audio_transcription.delta') { userText += ev.delta; return; }
  if (t === 'conversation.item.input_audio_transcription.completed') { userText = ev.transcript; console.log(`[check] ${since()} user transcript: ${userText}`); return; }
  if (t === 'lp.ready') { report.ready = ev; console.log(`[check] ${since()} lp.ready`, JSON.stringify(ev)); return; }
  if (t === 'lp.voice') { report.voices.push({ at: since(), ...ev }); console.log(`[check] ${since()} lp.voice ->`, ev.voice, ev.reason); return; }
  if (t === 'lp.error' || t === 'error') { report.errors.push(ev); console.log(`[check] ${since()} ${t}`, JSON.stringify(ev.error || ev).slice(0, 300)); return; }
  if (t === 'input_audio_buffer.speech_started') console.log(`[check] ${since()} speech_started`);
  if (t === 'input_audio_buffer.speech_stopped') { speechStopped = Date.now(); console.log(`[check] ${since()} speech_stopped`); }
  if (t === 'response.done') {
    const turn = { phase, status: ev.response?.status, audioBytes, seconds: +(audioBytes / 48000).toFixed(1), firstAudioMs: firstAudio ? firstAudio - (speechStopped || t0) : null, user: userText, assistant: transcript };
    report.turns.push(turn);
    console.log(`[check] ${since()} response.done (${phase}) status=${turn.status} audio=${turn.seconds}s latency=${turn.firstAudioMs}ms\n        assistant: ${transcript}`);
    audioBytes = 0; firstAudio = null; transcript = ''; userText = ''; speechStopped = 0;
    if (phase === 'greet') {
      if (audio) { phase = 'bn'; console.log(`[check] ${since()} streaming Bangla audio (${(audio.length / 48000).toFixed(1)}s)`); streamAudio(); }
      else { phase = 'bn'; ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'সর্বনিম্ন বিনিয়োগ কত?' }] } })); ws.send(JSON.stringify({ type: 'response.create' })); }
    } else if (phase === 'bn') {
      if (args.save && pcm.length) fs.writeFileSync(args.save, Buffer.concat(pcm));
      phase = 'en';
      ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Thanks. And when can I sell my shares?' }] } }));
      ws.send(JSON.stringify({ type: 'response.create' }));
    } else {
      done(report.turns.every((x) => x.status === 'completed' && x.audioBytes > 0 || x.phase === 'en') ? 0 : 1);
    }
  }
});
