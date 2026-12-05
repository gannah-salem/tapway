# Road Monitoring Map: pilot

Page: **خريطة مراقبة الطرق** (`#/road-map`). Scope: three routes only.

| Route | Length | Segments | Governorates crossed (approx.) |
|---|---|---|---|
| PR-01 Mansoura – Port Said | 121.8 km | 16 | Dakahlia, Damietta, Port Said |
| PR-02 Mansoura – Cairo | 129.0 km | 20 | Dakahlia, Qalyubia, Cairo |
| PR-03 Cairo – Port Said | 196.9 km | 22 | Cairo, Qalyubia, Ismailia, Sharqia, Port Said |

## What is real and what is demo
| Data | Status | Where |
|---|---|---|
| Road geometry and road names | **Real**: OpenStreetMap, routed with OSRM on 2026-12-05 | `js/data/pilot-routes.js` |
| Segment split (≤ 12 km, by road) | Derived from the real geometry | same file |
| Governorate of each segment | Real but approximate: point-in-polygon on geoBoundaries ADM1 (OSM, 2017) | same file |
| Governorate boundaries on the map | Real but approximate: loaded at runtime from geoboundaries.org (falls back to their API; the map works without them) | `js/ui/road-map-layers.js` |
| Speed limits | **Placeholder** (`source:'demo'`, `verified:false`). OSM has no official Egyptian limits | `db.pilotSpeedLimits` in `js/data/pilot-seed.js` |
| Intercity vehicles, drivers, trips, events | **Demo** | `js/data/pilot-seed.js` |

The demo events go into the **same event table** as all other TapWay events. The map counts are aggregated from that table per `segmentId`, the same way the backend will do it (see the SQL in `schema.sql`). When the backend is connected, the counts become real without any change to the page.

## Rules built in
- An event belongs to the **governorate where it happened** (the segment's governorate). A governorate admin sees counts and markers only for segments in their governorate. Other segments show 🔒. Road shapes are visible to everyone.
- A speed limit can only be marked *verified* with an official reference (decree or regulation number). A changed limit applies to future violations only.
- Every speeding event stores the limit **that was configured at that moment** and whether it was verified.

## How the geometry was produced (to refresh or add a route)
1. `GET https://router.project-osrm.org/route/v1/driving/{lng,lat};{lng,lat}?overview=full&geometries=geojson&steps=true`
2. Merge consecutive steps with the same `name` + `ref`. Merge pieces shorter than 1.5 km into the previous one.
3. Split pieces longer than 12 km into equal parts.
4. Simplify (Douglas–Peucker, about 13 m) and encode as polyline (precision 5).
5. Governorate = the geoBoundaries polygon containing the segment midpoint.

The public OSRM server is for light use only. For production, run your own OSRM or Valhalla instance on an Egypt OSM extract (Geofabrik), and store the segments in PostGIS (`road_segments`). The same instance then does **map matching** of the ESP32 GPS points to segments.

## Next steps before going beyond the pilot
1. Enter the official speed limit for each segment and vehicle type, with its reference.
2. Connect the backend so `/road-segments/stats` reads real events.
3. Only then add more routes or governorates.
