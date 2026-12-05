/* TapWay shared core — the original, tested data + service layer
 * (seed generator, pilot road network, governorate isolation, analytics),
 * loaded unchanged so the Express server and the in-browser demo mode
 * behave identically. */
import './legacy/_global.js';
import './legacy/config.js';
import './legacy/utils.js';
import './legacy/geo.js';
import './legacy/labels.js';
import './legacy/seed.js';
import './legacy/pilot-routes.js';
import './legacy/pilot-seed.js';
import './legacy/api.js';

const TW = globalThis.TW;
export default TW;
