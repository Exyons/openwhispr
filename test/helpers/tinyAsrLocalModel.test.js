const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const { EventEmitter } = require("node:events");
const { MessageChannel } = require("node:worker_threads");

const { TINYASR_MODELS, TINYASR_SHARED_FILES } = require("../../src/models/tinyAsrModels.js");
const {
  registryData,
  replaceRegistryData,
  getRegistryVersion,
  bundledRegistryData,
} = require("../../src/models/registryData.js");
const { files, installBundle } = require("../../src/helpers/tinyAsrBundle");
const { stagingPath } = require("../../src/helpers/cohereOnnxBundle");
const { getModelType, getRequiredModelFiles } = require("../../src/helpers/parakeetModelInfo");
const { createTinyAsrEngine, pickLanguage, joinWords } = require("../../src/workers/tinyAsrEngine");
const TinyAsrServer = require("../../src/helpers/tinyAsrServer");
const ParakeetServerManager = require("../../src/helpers/parakeetServer");

const MODEL = "tinyasr-en-ru-uk";
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const tempDir = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tinyasr-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test("every TinyASR pack pins its download to one commit and names its hash", () => {
  const entries = Object.values(TINYASR_MODELS);
  assert.ok(entries.length > 20);
  for (const { downloadUrl, sha256: hash, supportedLanguages, description } of entries) {
    assert.match(
      downloadUrl,
      /^https:\/\/raw\.githubusercontent\.com\/dkaraush\/tinyasr\/[a-f0-9]{40}\/models\//
    );
    assert.match(hash, /^[a-f0-9]{64}$/);
    assert.ok(supportedLanguages.length > 0);
    assert.doesNotMatch(description, /undefined/);
  }
});

test("the bundled engine is the file its README names", () => {
  const dir = path.join(__dirname, "../../src/workers/tinyasr");
  const readme = fs.readFileSync(path.join(dir, "README.md"), "utf8");
  assert.ok(readme.includes(sha256(fs.readFileSync(path.join(dir, "tinyasr.wasm")))));
});

test("TinyASR stays offered after a published catalog that doesn't know it", () => {
  assert.equal(Object.hasOwn(bundledRegistryData.parakeetModels, MODEL), false);
  assert.equal(
    replaceRegistryData({
      data: structuredClone(bundledRegistryData),
      manifestVersion: getRegistryVersion() + 1,
    }),
    true
  );
  assert.ok(registryData.parakeetModels[MODEL]);
  assert.equal(getModelType(MODEL), "tinyasr");
  assert.deepEqual(getRequiredModelFiles(MODEL), files);
});

test("pickLanguage maps the app's languages onto a pack's codes", () => {
  const pack = ["en", "ru", "uk"];
  assert.equal(pickLanguage(pack, "ru"), "ru");
  assert.equal(pickLanguage(pack, "en-US"), "en");
  assert.equal(pickLanguage(pack, "auto"), null);
  assert.equal(pickLanguage(pack, undefined), null);
  assert.equal(pickLanguage(pack, "de"), null, "a language the pack lacks is detected");
  assert.equal(pickLanguage(["nl", "no-Bokmål", "no-Nynorsk"], "no"), "no-Bokmål");
  assert.equal(pickLanguage(["zh-Hans", "zh-Hant"], "zh"), "zh-Hans");
  assert.equal(pickLanguage(["zh-Hans", "zh-Hant"], "zh-TW"), "zh-Hant");
  assert.equal(pickLanguage(["ja", "ja-Hira"], undefined), "ja");
});

test("joinWords leaves out the space before a joined word", () => {
  assert.equal(joinWords([{ text: "你" }, { text: "好", join: true }]), "你好");
  assert.equal(joinWords([{ text: "Hello," }, { text: "you" }]), "Hello, you");
  assert.equal(joinWords([]), "");
});

test("installBundle downloads, unpacks and publishes a pack, keeping verified archives", async (t) => {
  const target = path.join(tempDir(t), MODEL);
  const archives = new Map([["https://x/pack", zlib.gzipSync("model")]]);
  for (const { url, name } of TINYASR_SHARED_FILES) archives.set(url, zlib.gzipSync(name));
  const size = [...archives.values()].reduce((sum, bytes) => sum + bytes.length, 0);
  const config = { url: "https://x/pack", sha256: "pack", size };
  let downloads = 0;
  let failOn = TINYASR_SHARED_FILES[0].url;
  const progress = [];
  const options = {
    download: async (url, dest) => {
      if (url === failOn) throw new Error("offline");
      downloads += 1;
      fs.writeFileSync(dest, archives.get(url));
    },
    verify: async () => {},
    // What createDownloadSignal hands installers: a plain object, not an AbortSignal.
    signal: { aborted: false },
    onProgress: (bytes) => progress.push(bytes),
  };

  await assert.rejects(installBundle(config, target, options), /offline/);
  assert.equal(fs.existsSync(target), false);
  failOn = null;
  await assert.rejects(
    installBundle(config, target, { ...options, signal: { aborted: true } }),
    (error) => error.isAbort === true
  );
  assert.equal(fs.existsSync(target), false);
  await installBundle(config, target, options);

  assert.equal(downloads, 3, "the pack is not downloaded twice");
  assert.deepEqual(fs.readdirSync(target).sort(), [...files].sort());
  assert.equal(fs.readFileSync(path.join(target, "model.tzf"), "utf8"), "model");
  assert.equal(progress.at(-1), size);
  assert.equal(fs.existsSync(stagingPath(target)), false);
});

test("the engine reports unreadable model files instead of crashing", (t) => {
  const dir = tempDir(t);
  for (const file of files) fs.writeFileSync(path.join(dir, file), "not a model");
  const engine = createTinyAsrEngine();
  assert.throws(() => engine.load({ modelDir: dir }), /^Error: TinyASR: /);
  assert.throws(() => engine.transcribe({ samplesBuffer: new ArrayBuffer(4) }), /not loaded/);
});

function fakeWorker(transcribe) {
  const { port1, port2 } = new MessageChannel();
  const child = new EventEmitter();
  child.pid = 1;
  child.kill = () => {
    port2.close();
    setImmediate(() => child.emit("exit", 0));
    return true;
  };
  port2.on("message", ({ id, method, payload }) =>
    port2.postMessage({ id, result: method === "transcribe" ? transcribe(payload) : {} })
  );
  return { child, port: port1 };
}

test("ParakeetServerManager runs a TinyASR pack in its worker with the chosen language", async (t) => {
  const manager = new ParakeetServerManager();
  const requests = [];
  manager.tinyAsrServer = new TinyAsrServer({
    forkWorker: async (script) => {
      assert.match(script, /tinyAsrWorker\.js$/);
      return fakeWorker((payload) => {
        requests.push(payload);
        return {
          text: "One. Two.",
          tokenTimings: [
            { token: "One.", startTime: 0, endTime: 0.4 },
            { token: "Two.", startTime: 0.5, endTime: 0.9 },
          ],
        };
      });
    },
  });
  const dir = tempDir(t);
  manager.getModelsDir = () => dir;
  manager.isModelDownloaded = () => true;
  t.after(() => manager.stopServer());

  assert.equal(manager.isAvailable("offline", MODEL), true, "needs no sherpa-onnx binary");
  const started = await manager.startServer(MODEL);
  assert.deepEqual(started, { success: true, port: null, backend: "tinyasr-wasm" });
  assert.equal(manager.getServerStatus().modelName, MODEL);

  const wav = Buffer.alloc(44 + 32000);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + 32000, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24);
  wav.writeUInt32LE(32000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(32000, 40);
  for (let i = 44; i < wav.length; i += 2) wav.writeInt16LE(i % 4 ? 4000 : -4000, i);

  const result = await manager.transcribe(wav, { modelName: MODEL, language: "ru" });
  assert.equal(result.text, "One. Two.");
  assert.equal(result.sentenceTimings.length, 2);
  assert.equal(requests[0].language, "ru");
});

// Real speech through the real engine. Needs a downloaded pack and a 16 kHz mono WAV:
// TINYASR_MODEL_DIR=~/.cache/openwhispr/parakeet-models/tinyasr-en-ru-uk TINYASR_WAV=jfk.wav
test(
  "TinyASR transcribes speech, told the language or not",
  {
    skip: !(process.env.TINYASR_MODEL_DIR && process.env.TINYASR_WAV),
  },
  () => {
    const { wavToFloat32Samples } = require("../../src/helpers/ffmpegUtils");
    const samples = wavToFloat32Samples(fs.readFileSync(process.env.TINYASR_WAV));
    const samplesBuffer = new Uint8Array(samples).buffer;
    const engine = createTinyAsrEngine();
    engine.load({ modelDir: process.env.TINYASR_MODEL_DIR });
    for (const language of ["en", undefined, "de"]) {
      const start = performance.now();
      const result = engine.transcribe({ samplesBuffer, language });
      console.log(language, result.language, Math.round(performance.now() - start), result.text);
      assert.equal(result.language, "en");
      assert.match(result.text, /ask not what your country can do for you/i);
    }
  }
);
