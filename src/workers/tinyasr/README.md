# TinyASR engine

`tinyasr.wasm` is the unmodified `web/tinyasr-relaxed.wasm` (single thread, relaxed SIMD) from
[dkaraush/tinyasr](https://github.com/dkaraush/tinyasr) at commit
`c2e03f26442ab2e4b9e14c3919a85eede2f86d84`, licensed Apache-2.0 (see `LICENSE`).

SHA-256: `02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d`

The speech models are not bundled: `src/models/tinyAsrModels.js` pins them to the same commit. The
engine and model files share a format version, so update both together.
