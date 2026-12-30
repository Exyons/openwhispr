const fs = require("node:fs");
const path = require("node:path");

const WASM_PATH = path.join(__dirname, "tinyasr", "tinyasr.wasm");
const SAMPLE_RATE = 16000;
const ERROR_BYTES = 512;
const LANGUAGE_BYTES = 32;

const baseOf = (code) => code.split(/[-_]/)[0].toLowerCase();

// TinyASR recognizes exactly one language per call. Returns the engine's own code for the
// requested language, or null when the pack has to detect it. The first variant of a base
// ("no" -> "no-Bokmål", "zh" -> "zh-Hans") is the engine's default for it.
function pickLanguage(codes, requested) {
  if (new Set(codes.map(baseOf)).size === 1 && !requested) return codes[0];
  const wanted = String(requested ?? "")
    .trim()
    .replace(/_/g, "-")
    .toLowerCase();
  if (wanted && wanted !== "auto") {
    if (/^zh-(tw|hk|mo|hant)\b/.test(wanted) && codes.includes("zh-Hant")) return "zh-Hant";
    const match =
      codes.find((code) => code.toLowerCase() === wanted) ??
      codes.find((code) => baseOf(code) === baseOf(wanted));
    if (match) return match;
  }
  return new Set(codes.map(baseOf)).size === 1 ? codes[0] : null;
}

// Words arrive one by one; `join` marks one written without a space before it.
function joinWords(words) {
  return words
    .reduce((text, word) => text + (text && !word.join ? " " : "") + word.text, "")
    .trim();
}

// The C API of TinyASR (include/tinyasr.h, include/tinylid.h) over its WebAssembly memory.
function createTinyAsrEngine({ wasmPath = WASM_PATH } = {}) {
  let module = null;
  let wasm = null;
  let models = 0;
  let detector = 0;
  let languages = [];

  // The buffer is replaced whenever the memory grows, so it is read anew each time.
  const memory = () => new Uint8Array(wasm.memory.buffer);

  function readString(pointer) {
    if (!pointer) return "";
    const bytes = memory();
    return Buffer.from(bytes.subarray(pointer, bytes.indexOf(0, pointer))).toString("utf8");
  }

  function withBytes(bytes, run) {
    const pointer = wasm.tinyasr_alloc(bytes.byteLength);
    try {
      memory().set(bytes, pointer);
      return run(pointer, bytes.byteLength);
    } finally {
      wasm.tinyasr_dealloc(pointer, bytes.byteLength);
    }
  }

  const withString = (value, run) => withBytes(Buffer.from(`${value}\0`), run);

  // For calls that answer NULL and write the reason into a buffer.
  function orThrow(call) {
    return withBytes(new Uint8Array(ERROR_BYTES), (error) => {
      const pointer = call(error, ERROR_BYTES);
      if (!pointer) throw new Error(`TinyASR: ${readString(error) || "unknown error"}`);
      return pointer;
    });
  }

  function unload() {
    // Dropping the instance frees its whole memory, which WebAssembly can't shrink.
    wasm = null;
    models = 0;
    detector = 0;
    languages = [];
  }

  function load({ modelDir }) {
    unload();
    const read = (name) => fs.readFileSync(path.join(modelDir, name));
    module ??= new WebAssembly.Module(fs.readFileSync(wasmPath));
    try {
      wasm = new WebAssembly.Instance(module, {
        env: { now: () => performance.now() / 1000 },
      }).exports;
      const vad = read("silero_vad.onnx");
      withBytes(vad, (vadPointer, vadLength) => {
        models = withBytes(read("model.tzf"), (pointer, length) =>
          orThrow((error, size) =>
            wasm.tinyasr_load(pointer, length, vadPointer, vadLength, error, size)
          )
        );
        languages = Array.from({ length: wasm.tinyasr_lang_count(models) }, (_, index) =>
          readString(wasm.tinyasr_lang(models, index))
        );
        if (new Set(languages.map(baseOf)).size < 2) return;
        detector = withBytes(read("tinylid.bin"), (pointer, length) =>
          wasm.tinylid_load(pointer, length)
        );
        if (!detector || wasm.tinylid_set_vad(detector, vadPointer, vadLength) !== 0)
          throw new Error("TinyASR: the language detector could not be loaded");
      });
    } catch (error) {
      unload();
      throw error;
    }
    return { languages };
  }

  function detectLanguage(samples) {
    const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
    return withBytes(bytes, (audio) =>
      withString(languages.join(","), (candidates) =>
        withBytes(new Uint8Array(LANGUAGE_BYTES), (out) =>
          wasm.tinylid_detect(
            detector,
            audio,
            samples.length,
            candidates,
            out,
            LANGUAGE_BYTES,
            0
          ) === 1
            ? readString(out)
            : null
        )
      )
    );
  }

  function transcribe({ samplesBuffer, language }) {
    if (!models) throw new Error("TinyASR model is not loaded");
    const samples = new Float32Array(samplesBuffer);
    // No speech heard: the recognizer still has the last word, in the pack's first language.
    const code = pickLanguage(languages, language) ?? detectLanguage(samples) ?? languages[0];

    const file = withString(code, (lang) =>
      orThrow((error, size) => wasm.tinyasr_file_new(models, lang, 0, error, size))
    );
    const words = [];
    const drain = () => {
      for (let piece; (piece = wasm.tinyasr_file_next(file));)
        words.push(...JSON.parse(readString(piece)));
    };
    try {
      for (let start = 0; start < samples.length; start += SAMPLE_RATE) {
        const chunk = samples.subarray(start, start + SAMPLE_RATE);
        withBytes(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength), (pointer) =>
          wasm.tinyasr_file_push(file, pointer, chunk.length)
        );
        drain();
      }
      wasm.tinyasr_file_finish(file);
      drain();
    } finally {
      wasm.tinyasr_file_free(file);
    }

    return {
      text: joinWords(words),
      language: code,
      tokenTimings: words.map((word) => ({
        token: word.text,
        startTime: word.start,
        endTime: word.end,
      })),
    };
  }

  return { load, transcribe, unload };
}

module.exports = { createTinyAsrEngine, pickLanguage, joinWords };
