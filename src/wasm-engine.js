/*! koveraage WebAssembly engine loader. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0 */
/* Wraps the compiled engine in the same interface as the JavaScript engine. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KoveraageEngineWasm = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* bytes: ArrayBuffer or Uint8Array holding the .wasm module. Resolves to an engine. */
  function create(bytes) {
    return WebAssembly.instantiate(bytes, {}).then(function (res) {
      var ex = res.instance.exports, enc = new TextEncoder(), dec = new TextDecoder('utf-8');
      function run(request) {
        var input = enc.encode(JSON.stringify(request === undefined ? null : request));
        var ptr = ex.koveraage_alloc(input.length);
        new Uint8Array(ex.memory.buffer, ptr, input.length).set(input);
        var out = ex.koveraage_run(ptr, input.length);
        ex.koveraage_free(ptr, input.length);
        var len = new DataView(ex.memory.buffer).getUint32(out, true);
        var text = dec.decode(new Uint8Array(ex.memory.buffer, out + 4, len));
        ex.koveraage_free(out, len + 4);
        return JSON.parse(text);
      }
      var probe = run({ op: 'none' });
      if (!probe || typeof probe.version !== 'string') throw new Error('engine did not answer');
      return {
        name: 'WebAssembly', version: probe.version, contract: probe.contract, run: run,
        validate: function (ds) { return run({ op: 'validate', dataset: ds }).problems; },
        analyze: function (ds) { return run({ op: 'analyze', dataset: ds }); },
        provenance: function (ds, subject) { return run({ op: 'provenance', dataset: ds, subject: subject }); }
      };
    });
  }
  return { create: create };
});
