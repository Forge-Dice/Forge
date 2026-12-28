// Ein Arbeiter malt Bilder, bis keine mehr da sind (gestartet von alleBilder in werk.js).
import { parentPort } from 'node:worker_threads';
import { maler } from './malen.js';

const m = maler();
parentPort.on('message', async (name) => {
  if (name === null) { parentPort.close(); return; }
  try { parentPort.postMessage({ bilder: await m.male(name) }); } catch (err) { parentPort.postMessage({ fehler: `${name}: ${err.stack}` }); }
});
