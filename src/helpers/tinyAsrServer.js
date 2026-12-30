const path = require("node:path");
const CohereOnnxServer = require("./cohereOnnxServer");

// Runs TinyASR (WebAssembly, no native binary) in its own utility process, with the same
// lifecycle as the Cohere worker: started on demand, unloaded when idle, killed on cancel.
class TinyAsrServer extends CohereOnnxServer {
  constructor(options = {}) {
    super({
      label: "TinyASR",
      backend: "tinyasr-wasm",
      serviceName: "openwhispr-tinyasr",
      workerScript: path.join(__dirname, "..", "workers", "tinyAsrWorker.js"),
      availabilityCheck: () => true,
      ...options,
    });
  }
}

module.exports = TinyAsrServer;
