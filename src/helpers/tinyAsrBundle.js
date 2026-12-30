const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const zlib = require("node:zlib");
const { pipeline } = require("node:stream/promises");
const { TINYASR_SHARED_FILES } = require("../models/tinyAsrModels.js");
const { stagingPath, keptFileIsValid, publish } = require("./cohereOnnxBundle");

const files = ["model.tzf", ...TINYASR_SHARED_FILES.map(({ name }) => name)];

// Downloads the language pack and the two files every pack needs, each checked against its
// hash, then unpacks them in staging and moves the finished folder into place. An interrupted
// install keeps the archives it already verified.
async function installBundle(
  config,
  target,
  { download, signal, onProgress, beforePublish, verify = defaultVerify }
) {
  const staging = stagingPath(target);
  await fsp.mkdir(staging, { recursive: true });

  const entries = [
    { name: "model.tzf", url: config.url, sha256: config.sha256 },
    ...TINYASR_SHARED_FILES,
  ];
  let done = 0;
  for (const { name, url, sha256 } of entries) {
    const archive = path.join(staging, `${name}.gz`);
    if (!(await keptFileIsValid(archive, sha256, verify, signal))) {
      await download(url, archive, {
        expectedSha256: sha256,
        signal,
        onProgress: (bytes) => onProgress?.(done + bytes, config.size),
      });
    }
    done += (await fsp.stat(archive)).size;
    onProgress?.(done, config.size);
  }

  for (const { name } of entries) {
    const archive = path.join(staging, `${name}.gz`);
    await pipeline(
      fs.createReadStream(archive),
      zlib.createGunzip(),
      fs.createWriteStream(path.join(staging, name))
    );
    // createDownloadSignal's plain signal, not an AbortSignal: it can only be polled.
    if (signal?.aborted) throw Object.assign(new Error("Download cancelled"), { isAbort: true });
  }
  beforePublish?.();
  for (const { name } of entries) await fsp.rm(path.join(staging, `${name}.gz`), { force: true });
  await publish(staging, target);
}

function defaultVerify(file, sha256, signal) {
  return require("./downloadUtils").verifyFileSha256(file, sha256, signal);
}

module.exports = { files, installBundle };
