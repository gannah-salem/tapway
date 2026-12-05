/* Makes the original TapWay data/service layer (written as classic browser scripts
 * that share a global `TW` namespace) loadable as ES modules in Node and in the browser. */
const g = globalThis;
if (!g.window) g.window = g;
g.TW = g.TW || {};
