const { createTinyAsrEngine } = require("./tinyAsrEngine");

function startWorker() {
  const engine = createTinyAsrEngine();
  const handlers = { load: engine.load, transcribe: engine.transcribe };

  process.parentPort.once("message", (event) => {
    const port = event.ports[0];
    port.on("message", ({ data: { id, method, payload } }) => {
      try {
        if (!Object.hasOwn(handlers, method)) throw new Error(`unknown method: ${method}`);
        port.postMessage({ id, result: handlers[method](payload) });
      } catch (error) {
        port.postMessage({ id, error: { message: error?.message || String(error) } });
        // A trap leaves the engine's memory in an unknown state: start over with a new worker.
        if (error instanceof WebAssembly.RuntimeError) setTimeout(() => process.exit(1), 50);
      }
    });
    port.start();
  });
}

if (process.parentPort) startWorker();
