// Spricht Text mit einer Piper-Stimme, komplett auf dem Gerät. Läuft als Modul-Worker.
import * as ort from './ort.wasm.min.mjs';
const hier = new URL('./', import.meta.url).href;
const QUELLE = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/thorsten/';
ort.env.wasm.wasmPaths = hier;
ort.env.wasm.numThreads = 1;                       // mehr erlaubt GitHub Pages nicht

let sitzung, konfig, teile, erzeuge;

async function holen(url, melde){                  // einmal laden, danach aus dem Gerätespeicher
  const lager = await caches.open('stimme-v1');
  let r = await lager.match(url);
  if (r) return new Uint8Array(await r.arrayBuffer());
  r = await fetch(url);
  if (!r.ok) throw new Error('Laden fehlgeschlagen (' + r.status + ')');
  const gesamt = +r.headers.get('content-length') || 0, stuecke = []; let n = 0;
  for (const l = r.body.getReader();;){ const {done, value} = await l.read(); if (done) break; stuecke.push(value); n += value.length; if (melde) melde(n, gesamt); }
  const daten = new Uint8Array(n); let o = 0;
  for (const s of stuecke){ daten.set(s, o); o += s.length; }
  await lager.put(url, new Response(daten));
  return daten;
}
async function laden(stufe){
  const basis = QUELLE + stufe + '/de_DE-thorsten-' + stufe + '.onnx';
  if (!teile){
    erzeuge = (0, eval)(await (await fetch(hier + 'piper_phonemize.js')).text() + ';createPiperPhonemize');
    const [wasm, daten] = await Promise.all(['piper_phonemize.wasm','piper_phonemize.data'].map(n => fetch(hier + n).then(r => r.arrayBuffer())));
    teile = {wasm, daten};
  }
  konfig = JSON.parse(new TextDecoder().decode(await holen(basis + '.json')));
  const modell = await holen(basis, (n, g) => postMessage({art:'fortschritt', n, g}));
  if (sitzung) await sitzung.release();
  postMessage({art:'fortschritt', fertig:true});
  sitzung = await ort.InferenceSession.create(modell, {executionProviders:['wasm']});
}
async function laute(text){
  const zeilen = [];
  const m = await erzeuge({ wasmBinary: teile.wasm, getPreloadedPackage: () => teile.daten, locateFile: n => hier + n,
    print: z => zeilen.push(z), printErr: () => {} });
  m.callMain(['-l', konfig.espeak.voice, '--input', JSON.stringify([{text}]), '--espeak_data', '/espeak-ng-data']);
  return zeilen.flatMap(z => JSON.parse(z).phonemes);
}
function nummern(phoneme){
  const k = konfig.phoneme_id_map, ids = [...k['^'], ...k['_']];
  // „ch“ wie in „ich“ kommt als zwei Zeichen an, manche Stimmen kennen es nur als eines
  const folge = k['\u00e7'] ? [...phoneme.join('').replace(/c\u0327/g, '\u00e7')] : phoneme;
  for (const p of folge) if (k[p]) ids.push(...k[p], ...k['_']);
  ids.push(...k['$']);
  return ids;
}
async function sprechen(text, tempo){
  const ids = nummern(await laute(text)), i = konfig.inference;
  const aus = await sitzung.run({
    input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]),
    scales: new ort.Tensor('float32', Float32Array.of(i.noise_scale, i.length_scale * tempo, i.noise_w), [3]),
  });
  const ton = aus.output.data, rate = konfig.audio.sample_rate;
  let max = .01; for (const x of ton) max = Math.max(max, Math.abs(x));
  const wav = new DataView(new ArrayBuffer(44 + ton.length * 2)), s = (o, t) => [...t].forEach((c, j) => wav.setUint8(o + j, c.charCodeAt(0)));
  s(0,'RIFF'); wav.setUint32(4, 36 + ton.length*2, true); s(8,'WAVEfmt '); wav.setUint32(16,16,true); wav.setUint16(20,1,true); wav.setUint16(22,1,true);
  wav.setUint32(24,rate,true); wav.setUint32(28,rate*2,true); wav.setUint16(32,2,true); wav.setUint16(34,16,true); s(36,'data'); wav.setUint32(40,ton.length*2,true);
  for (let j = 0; j < ton.length; j++) wav.setInt16(44 + j*2, ton[j] / max * 32000, true);
  return {wav: wav.buffer, dauer: ton.length / rate};
}
let kette = Promise.resolve();
onmessage = ({data}) => { kette = kette.then(async () => {
  try {
    if (data.art === 'laden'){ await laden(data.stufe); postMessage({nr:data.nr, art:'ok'}); }
    else { const t = performance.now(), e = await sprechen(data.text, data.tempo || 1); postMessage({nr:data.nr, art:'ok', ...e, rechnen:(performance.now() - t)/1000}, [e.wav]); }
  } catch(e){ postMessage({nr:data.nr, art:'fehler', text:String(e && e.message || e)}); }
}); };
