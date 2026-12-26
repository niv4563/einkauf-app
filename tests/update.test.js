/* NAS-Updates: nur unterschriebene, neuere Pakete; Neustart mit neuem Serverteil; Rückfall, wenn er nicht startet */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), C = require('crypto'), { spawn } = require('child_process');
const SRV = path.join(__dirname, '../nas/server.js'), QT = fs.readFileSync(SRV, 'utf8'), K = C.generateKeyPairSync('rsa', { modulusLength: 2048 }), FREMD = C.generateKeyPairSync('rsa', { modulusLength: 2048 });
const b = s => Buffer.from(s).toString('base64'), warte = ms => new Promise(r => setTimeout(r, ms));
const paket = (version, server = QT) => Buffer.from(JSON.stringify({ version, neu: ['Test'], server, files: { 'index.html': b('App ' + version), 'build-info.js': b(`"version": "${version}"`) } }));
test('NAS-Updates', { timeout: 60000 }, async t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ein-')), www = path.join(d, 'www'); fs.mkdirSync(www); fs.writeFileSync(path.join(www, 'index.html'), 'App 1.0.0'); fs.writeFileSync(path.join(www, 'build-info.js'), '{"version": "1.0.0"}');
  let rel = { v: '1.0.0' };
  const gh = http.createServer((q, a) => { if (q.url === '/latest') { a.writeHead(302, { location: 'http://x/releases/tag/v' + rel.v }); return a.end(); } const f = q.url === `/download/v${rel.v}/Einkauf-App.json` ? rel.p : q.url === `/download/v${rel.v}/Einkauf-App.json.sig` ? C.sign('sha256', rel.p, rel.k || K.privateKey).toString('base64') : null; a.writeHead(f ? 200 : 404); a.end(f || ''); }).listen(0, '127.0.0.1'); await new Promise(r => gh.on('listening', r));
  const port = await new Promise(r => { const s = http.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  let kind, aus = '';
  const start = async () => { kind = spawn('node', [SRV], { env: { ...process.env, DATEN: path.join(d, 'daten'), WWW: www, PORT: port, NETZWACHE: '0', PAKET_PUB: K.publicKey.export({ type: 'spki', format: 'pem' }), UPDATE_QUELLE: `http://127.0.0.1:${gh.address().port}`, BEWAEHRT: '600' } }); kind.stdout.on('data', x => aus += x); kind.stderr.on('data', x => aus += x); kind.ende = new Promise(r => kind.on('exit', c => r(c))); for (let i = 0; i < 50; i++) { try { return await version(); } catch (e) { await warte(60); } } throw new Error('startet nicht: ' + aus); };
  const version = async () => (await (await fetch(`http://127.0.0.1:${port}/app-version`)).json()), seite = async () => (await fetch(`http://127.0.0.1:${port}/`)).text(), stopp = async () => { kind.kill(); await kind.ende; };
  fs.mkdirSync(path.join(d, 'daten'));
  const bis = async f => { for (let i = 0; i < 60; i++) { try { if (await f()) return true; } catch (e) { } await warte(60); } return false; };
  t.after(() => { kind?.kill('SIGKILL'); gh.close(); fs.rmSync(d, { recursive: true, force: true }); });
  assert.equal((await start()).v, '1.0.0'); assert.equal(await seite(), 'App 1.0.0'); await stopp();
  rel = { v: '1.1.0', p: paket('1.1.0'), k: FREMD.privateKey }; await start(); await warte(400); assert.equal((await version()).v, '1.0.0', 'fremde Unterschrift abgelehnt'); assert.match(aus, /Unterschrift ungültig/); await stopp();
  rel = { v: '1.2.0', p: paket('1.1.0') }; await start(); await warte(400); assert.equal((await version()).v, '1.0.0', 'Version im Paket muss stimmen'); await stopp();
  rel = { v: '1.1.0', p: paket('1.1.0') }; await start(); assert.ok(await bis(async () => (await version()).v === '1.1.0')); assert.equal(await seite(), 'App 1.1.0', 'ohne Neustart'); assert.deepEqual((await version()).neu, ['Test']); await stopp();
  rel = { v: '1.0.5', p: paket('1.0.5') }; await start(); await warte(300); assert.equal(await seite(), 'App 1.1.0', 'bleibt nach Neustart, kein Rückschritt'); await stopp();
  rel = { v: '1.0.0' }; fs.appendFileSync(path.join(d, 'daten/app/paket.json'), ' '); await start(); assert.equal(await seite(), 'App 1.0.0', 'verändertes Paket wird nicht benutzt'); await stopp();
  rel = { v: '1.3.0', p: paket('1.3.0', QT.replace("P === 'GET /gesund'", "P === 'GET /neu3'")) }; await start(); assert.equal(await kind.ende, 0, 'beendet sich für den neuen Serverteil'); await start(); assert.equal((await fetch(`http://127.0.0.1:${port}/neu3`)).status, 200, 'neuer Serverteil läuft'); assert.equal(await seite(), 'App 1.3.0'); await stopp();
  rel = { v: '1.4.0', p: paket('1.4.0', 'process.exit(3)') }; await start(); await kind.ende; for (let i = 0; i < 3; i++) { kind = spawn('node', [SRV], { env: { ...kind.spawnargs && process.env, DATEN: path.join(d, 'daten'), WWW: www, PORT: port, PAKET_PUB: K.publicKey.export({ type: 'spki', format: 'pem' }), UPDATES: '0', NETZWACHE: '0' } }); assert.equal(await new Promise(r => kind.on('exit', r)), 3); }
  assert.equal((await start()).v, '1.0.0', 'nach drei Fehlstarts wieder der mitgelieferte Teil'); assert.equal((await fetch(`http://127.0.0.1:${port}/v1/daten`)).status, 401); await warte(300); assert.equal((await version()).v, '1.0.0', 'defekte Version nicht erneut'); await stopp();
});
test('Schlüssel im Server ist der veröffentlichte', () => assert.ok(QT.includes(fs.readFileSync(path.join(__dirname, '../nas/paket.pub'), 'utf8').trim())));
