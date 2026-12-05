# TapWay — API contracts

> **Implemented** by the Express server (`server/index.js`). The single route table that maps each endpoint to its service function is `shared/routes.js`; the React client builds its requests from the same table. All paths below are served under `/api`. Additional: `GET /api/health`, `GET /auth/me`, `DELETE /model-metrics/behavior`.

The frontend already talks to these resources through `js/services/api.js` (a mock).
When the backend exists, each mock function is replaced by a `fetch()` call with the
same inputs and the same response shape, and no page has to change.

* Base URL: `TW.config.apiBaseUrl` (e.g. `https://api.tapway.example/v1`)
* Auth: `Authorization: Bearer <token>` on every request.
* Times are Unix milliseconds in the frontend; the API may send ISO-8601 strings, and the conversion happens once in `api.js`.
* Coordinates are `[lat, lng]`.
* Errors look like `{ "status": 403, "message": "…Arabic message for the user…" }`.

## Governorate isolation (must be enforced by the backend)

| Caller | `governorateId` query param | Result |
|---|---|---|
| `gov_admin` of DAK | missing or `DAK` | DAK data only |
| `gov_admin` of DAK | `CAI` | **403** |
| `gov_admin` of DAK | `GET /vehicles/V-CAI-001` | **403** (the record belongs to CAI) |
| `super_admin` | missing or `all` | all governorates |
| `super_admin` | `CAI` | CAI only |

The backend takes the caller's governorate from the **token**, never from the request.
`docs/schema.sql` also adds PostgreSQL row-level security as a second safety net.
The mock reproduces this rule in `resolveGov()` and `assertAccess()`.

---

## Auth
| Method & path | Mock function | Body / params | Response |
|---|---|---|---|
| `POST /auth/login` | `auth.login` | `{username, password}` | `{token, user}` |
| `GET /auth/me` | `auth.resume` | — | `user` |
| `PATCH /auth/me` | `auth.updateProfile` | `{fullName, email}` | `user` |
| `POST /auth/change-password` | `auth.changePassword` | `{current, next}` | `{ok}` |
| `POST /auth/logout` | `auth.logout` | — | `204` |

`user = { id, username, fullName, email, role: 'super_admin'|'gov_admin', governorateId|null, lastLoginAt }`

## Governorates & admins (super admin only, except `GET /governorates`)
| Method & path | Mock | Notes |
|---|---|---|
| `GET /governorates` | `governorates.list` | gov admins receive only their own. Adds counts: `vehicleCount, driverCount, adminCount, roadCount, openEmergencies` |
| `POST /governorates` | `governorates.create` | `{id:'ABC', nameAr, nameEn, lat, lng}` |
| `PATCH /governorates/:id` | `governorates.update` | `{nameAr, nameEn, active}` |
| `GET /admins` | `admins.list` | |
| `POST /admins` | `admins.create` | `{username, fullName, email, governorateId}`; the backend emails a one-time activation link |
| `PATCH /admins/:id` | `admins.update` | `{fullName, email, governorateId}` |
| `POST /admins/:id/activate` · `/deactivate` | `admins.setActive` | deactivation revokes active sessions |
| `POST /admins/:id/password-reset` | `admins.requestPasswordReset` | emails a one-time link; the super admin never sees passwords |

## Vehicles
`GET /vehicles?governorateId=` → list of:
```json
{
  "id": "V-CAI-001", "governorateId": "CAI", "governorateName": "القاهرة",
  "type": "microbus", "plateNumber": "ق ل ط 2732", "routeId": "RT-CAI-01", "routeName": "خط 1 · …",
  "model": "Toyota HiAce", "year": 2019, "capacity": 14,
  "status": "moving",
  "currentTrip": { "id": "T-002598", "startTime": 1764900000000, "routeId": "RT-CAI-01" },
  "currentDriver": { "id": "D-CAI-004", "fullName": "…", "phone": "010…" },
  "position": [30.0447, 31.2372], "heading": 35, "speedKmh": 64, "lastUpdate": 1764901234000,
  "dataSource": "live",
  "device": { "connection": "online", "lastPacketAt": 1764901234000, "deviceId": "ESP32-CAI-001" },
  "currentSegment": { "segmentId": "SG-0004", "roadId": "RD-CAI-02", "roadName": "كوبري قصر النيل", "matchDistanceM": 6, "limitKmh": 50, "limitVerified": false, "limitSource": "demo" },
  "isSpeeding": true,
  "distanceFromRouteM": 4,
  "activeAlerts": { "emergency": 0, "deviation": 0, "total": 3 }
}
```
`dataSource` is one of `live | simulation | demo | offline`, and the UI always shows it.

| Method & path | Mock | Notes |
|---|---|---|
| `GET /vehicles/:id` | `vehicles.get` | same as above + `device` (full: firmware, gsmSignal, batteryPct, sdBufferedRecords, components{}), `route` (with geometry), `gpsPath` ([[lat,lng]…] of the current trip) |
| `GET /gps-logs?vehicleId=&limit=` | `vehicles.telemetry` | `[{timestamp, position, speedKmh, satellites, hdop, acc:{x,y,z}, gyro:{x,y,z}, source}]` |
| `POST /vehicles` | `vehicles.create` | `{governorateId (super only), type, plateNumber, routeId, model, year, capacity}` |
| `PATCH /vehicles/:id` | `vehicles.update` | `+ status` |

## Drivers & trips
| Method & path | Mock | Notes |
|---|---|---|
| `GET /drivers` | `drivers.list` | adds `licenseState: valid|expiring|expired`, `licenseDaysLeft`, `currentAssignment {tripId, vehicleId, plateNumber, startTime}` |
| `GET /drivers/:id` | `drivers.get` | |
| `POST /drivers` · `PATCH /drivers/:id` | `drivers.create/update` | `{fullName, phone, licenseNumber, licenseExpiry (YYYY-MM-DD), status}` |
| `GET /trips?vehicleId=&driverId=&status=&limit=` | `trips.list` | `{id, vehicleId, driverId, routeId, startTime, endTime|null, status}` + display names |

A driver has **no** `vehicleId`. The link is always a trip.

## Routes, roads, segments
| Method & path | Mock | Notes |
|---|---|---|
| `GET /routes` | `routes.list` | `{id, code, nameAr, geometry, roadIds, segmentIds, lengthM}` |
| `GET /roads` | `roads.list` | each road includes `segments[]` (in production: `GET /roads/:id/segments`) |
| `PATCH /roads/:id` | `roads.update` | `{nameAr, nameEn, status}` |
| `PATCH /road-segments/:id` | `roads.updateSegment` | `{microbus, bus, limitReference, verified, active}`. `verified=true` requires `limitReference` |

Segment:
```json
{ "id": "SG-0004", "roadId": "RD-CAI-02", "order": 1, "start": [..], "end": [..], "geometry": [[..],[..]],
  "lengthM": 503, "speedLimits": { "microbus": 50, "bus": 40 },
  "verified": false, "limitSource": "demo", "limitReference": "", "active": true, "updatedAt": 0, "updatedBy": "" }
```

## Events (violations, behaviour, emergencies, device alerts)
`GET /violations?governorateId=&from=&to=&category=&type=&severity=&status=&vehicleId=&driverId=`

```json
{
  "id": "EV-00042", "type": "speeding", "category": "road",
  "vehicleId": "V-CAI-001", "tripId": "T-002598", "driverId": "D-CAI-004", "routeId": "RT-CAI-01",
  "roadId": "RD-CAI-02", "segmentId": "SG-0004", "governorateId": "CAI",
  "timestamp": 1764901234000, "location": [30.04, 31.23],
  "severity": "medium", "source": "speed_engine", "status": "new",
  "details": { "speedKmh": 64, "limitKmh": 50, "excessKmh": 14, "vehicleType": "microbus", "durationSec": 12, "limitVerified": false },
  "notes": [{ "at": 0, "by": "…", "text": "…" }]
}
```
`details` by type:
* behaviour: `{confidence, peakG, modelVersion, windowSec}`
* `route_deviation`: `{distanceM, durationSec, thresholdM, ongoing}` + `routePoint` (last point on the route)
* `possible_rollover`: `{validated:false, rollDeg, pitchDeg, durationSec, speedBeforeKmh, sensor:{accX..gyroZ}, buzzerTriggered, gpsFix}`
* device: `{durationSec}` or `{lastPacketAt}`

| Method & path | Mock |
|---|---|
| `GET /violations/:id` | `events.get` |
| `PATCH /violations/:id/status` `{status, note}` | `events.updateStatus` (a note is required to resolve) |

## Road monitoring map (pilot)
Road **geometry is public** (every role sees every pilot segment). **Events and counts are scoped** to the governorate where the event happened (`events.governorate_id` = the segment's governorate).

| Method & path | Mock | Notes |
|---|---|---|
| `GET /road-network?network=pilot` | `roadMonitoring.network` | `{source, routes[], segments[]}`; each segment has `speedLimits.{bus,microbus} = {limitKmh, source:'demo'|'unverified'|'official', reference, verified}` and `editable` |
| `GET /road-segments/stats?from=&to=&types=&vehicleType=&governorateId=` | `roadMonitoring.stats` | `{ "PR-01-S03": {speeding, behavior, deviation, emergency, total, restricted:false} }`. Segments outside the caller's governorate get `{restricted:true}` and no numbers |
| `GET /road-network/violations?routeId=&segmentId=&types=&vehicleType=&from=&to=` | `roadMonitoring.events` | same event shape as `/violations`, plus `segmentId`, `routeId` |
| `PATCH /road-segments/:id/speed-limits/:vehicleType` | `roadMonitoring.updateSpeedLimit` | `{limitKmh, reference, verified}`; `verified:true` requires `reference`; gov admins only for segments in their governorate |

Segment:
```json
{ "id": "PR-03-S08", "routeId": "PR-03", "seq": 8, "roadName": "طريق القاهرة – الاسماعيليه الصحراوي", "roadRef": "15",
  "name": "المقطع 8 · كم 43.6 – 54.5", "governorateId": "CAI", "governorateName": "القاهرة",
  "startKm": 43.6, "endKm": 54.5, "lengthM": 10919, "start": [..], "end": [..], "geometry": [[lat,lng],...], "geometrySource": "osm",
  "speedLimits": { "bus": { "limitKmh": 80, "source": "demo", "reference": "", "verified": false }, "microbus": { ... } } }
```

## Analytics & model metrics
| Method & path | Mock | Response |
|---|---|---|
| `GET /analytics/overview?from=&to=` | `analytics.overview` | vehicles/connection counts, violations, deviations, emergencies, byType, byGovernorate (super) |
| `GET /analytics/report?from=&to=` | `analytics.report` | perDay, byCategory, byType, byVehicle, byRoad, speeding, deviations, emergencies, activity, byGovernorate |
| `GET /model-metrics/behavior` | `modelMetrics.get` | `null` until real results are imported |
| `POST /model-metrics/behavior` | `modelMetrics.importBehavior` | body = evaluation JSON (below) |

Evaluation file (exported from the training notebook):
```json
{
  "modelVersion": "behavior-cnn-lstm-v1.0",
  "evaluatedAt": "2026-11-30",
  "dataset": "test split, 20%",
  "accuracy": 0.0, "precision": 0.0, "recall": 0.0, "f1": 0.0,
  "labels": ["Sudden Acceleration", "Sudden Braking", "Sudden Left Turn", "Sudden Right Turn"],
  "confusionMatrix": [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]]
}
```
Rows of `confusionMatrix` = actual class, columns = predicted class.

## Device → backend (ESP32, Phase 5)
`POST /device/telemetry` (device API key, not a user token). The device sends batches and replays its SD buffer after a network loss:
```json
{ "deviceId": "ESP32-CAI-001", "packets": [
  { "t": 1764901234000, "lat": 30.0447, "lng": 31.2372, "speedKmh": 41.5, "heading": 35, "sats": 9, "hdop": 0.9,
    "acc": [0.02, -0.11, 0.98], "gyro": [1.2, -0.4, 5.6], "buffered": false } ] }
```
Response (so the device can update its LCD and buzzer rule):
```json
{ "segment": { "id": "SG-0004", "roadNameAr": "كوبري قصر النيل", "limitKmh": 50, "verified": true },
  "config": { "speedToleranceKmh": 5, "speedPersistenceSec": 5, "rolloverRollDeg": 60, "rolloverDurationSec": 2 },
  "configVersion": 12 }
```
`POST /device/events` for events detected on the device itself (possible rollover).

## Real-time (Phase 3–5)
`WS /stream?governorateId=` pushes `vehicle.position`, `event.created` and `event.updated` messages
(the same shapes as above, filtered by the token's governorate). The pages already reload through
`TW.app.refreshAlerts()` and the tracking page's `loadVehicles()`, which are the places to subscribe.
