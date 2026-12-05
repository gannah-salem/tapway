-- TapWay — proposed database schema (PostgreSQL 15+ with PostGIS)
-- Phase 3 target. Mirrors the records produced by js/data/seed.js.
-- Geometry uses SRID 4326 (WGS84 lat/lng), the same as GPS.

CREATE EXTENSION IF NOT EXISTS postgis;

-- ---------- Governorates & administrators ----------
CREATE TABLE governorates (
  id           CHAR(3) PRIMARY KEY,               -- 'CAI', 'DAK' ...
  name_ar      TEXT NOT NULL,
  name_en      TEXT,
  center       GEOGRAPHY(POINT, 4326) NOT NULL,
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TYPE admin_role AS ENUM ('super_admin', 'gov_admin');

CREATE TABLE admins (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username       TEXT NOT NULL UNIQUE,
  full_name      TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,                     -- argon2id / bcrypt, never plain text
  role           admin_role NOT NULL,
  governorate_id CHAR(3) REFERENCES governorates(id),
  active         BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- a governorate admin belongs to exactly one governorate; a super admin to none
  CONSTRAINT admin_scope CHECK (
    (role = 'gov_admin'   AND governorate_id IS NOT NULL) OR
    (role = 'super_admin' AND governorate_id IS NULL))
);

CREATE TABLE password_reset_tokens (
  token_hash  TEXT PRIMARY KEY,                     -- store a hash of the one-time token
  admin_id    UUID NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ
);

CREATE TABLE admin_activity (
  id        BIGSERIAL PRIMARY KEY,
  admin_id  UUID NOT NULL REFERENCES admins(id),
  action    TEXT NOT NULL,
  details   JSONB,
  at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Roads, segments, speed limits ----------
CREATE TABLE roads (
  id             TEXT PRIMARY KEY,                  -- 'RD-CAI-01'
  governorate_id CHAR(3) NOT NULL REFERENCES governorates(id),
  name_ar        TEXT NOT NULL,
  name_en        TEXT,
  geometry       GEOGRAPHY(LINESTRING, 4326) NOT NULL,
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'closed'))
);

CREATE TABLE road_segments (
  id             TEXT PRIMARY KEY,                  -- 'SG-0001'
  road_id        TEXT NOT NULL REFERENCES roads(id) ON DELETE CASCADE,
  governorate_id CHAR(3) NOT NULL REFERENCES governorates(id),
  seq            INT NOT NULL,
  name           TEXT,                              -- e.g. 'المقطع 3 · كم 5.1 – 16.9'
  start_km       REAL, end_km REAL,
  geometry       GEOGRAPHY(LINESTRING, 4326) NOT NULL,
  geometry_source TEXT NOT NULL DEFAULT 'osm',      -- where the shape came from (OpenStreetMap)
  osm_road_ref   TEXT,                              -- e.g. '15' for the Cairo–Ismailia desert road
  active         BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (road_id, seq)
);
CREATE INDEX road_segments_geom_idx ON road_segments USING GIST (geometry);

CREATE TYPE vehicle_type AS ENUM ('microbus', 'bus');

-- one row per segment and vehicle type, so each type can have its own limit
CREATE TABLE segment_speed_limits (
  segment_id     TEXT NOT NULL REFERENCES road_segments(id) ON DELETE CASCADE,
  vehicle_type   vehicle_type NOT NULL,
  limit_kmh      SMALLINT NOT NULL CHECK (limit_kmh BETWEEN 10 AND 140),
  source         TEXT NOT NULL DEFAULT 'unverified' CHECK (source IN ('demo','unverified','official')),
  verified       BOOLEAN NOT NULL DEFAULT FALSE,   -- TRUE only when checked against an official source
  reference      TEXT,                             -- decree / regulation number
  updated_by     UUID REFERENCES admins(id),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (segment_id, vehicle_type),
  CONSTRAINT verified_needs_reference CHECK (NOT verified OR reference IS NOT NULL)
);

-- ---------- Routes (assigned lines) ----------
CREATE TABLE routes (
  id             TEXT PRIMARY KEY,                  -- 'RT-CAI-01'
  governorate_id CHAR(3) NOT NULL REFERENCES governorates(id),
  code           TEXT NOT NULL,
  name_ar        TEXT NOT NULL,
  geometry       GEOGRAPHY(LINESTRING, 4326) NOT NULL,
  active         BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE route_segments (                       -- one route contains many segments
  route_id    TEXT NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  segment_id  TEXT NOT NULL REFERENCES road_segments(id),
  seq         INT NOT NULL,
  PRIMARY KEY (route_id, seq)
);

-- ---------- Vehicles, devices, drivers, trips ----------
CREATE TABLE vehicles (
  id               TEXT PRIMARY KEY,                -- 'V-CAI-001'
  governorate_id   CHAR(3) NOT NULL REFERENCES governorates(id),
  type             vehicle_type NOT NULL,
  plate_number     TEXT NOT NULL UNIQUE,
  default_route_id TEXT REFERENCES routes(id),
  model            TEXT,
  year             SMALLINT,
  capacity         SMALLINT,
  status           TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('moving', 'stopped', 'offline', 'maintenance')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE devices (
  id              TEXT PRIMARY KEY,                 -- 'ESP32-CAI-001'
  vehicle_id      TEXT UNIQUE REFERENCES vehicles(id),
  api_key_hash    TEXT NOT NULL,                    -- each device authenticates with its own key
  firmware        TEXT,
  last_packet_at  TIMESTAMPTZ,
  gsm_signal      SMALLINT,
  battery_pct     SMALLINT,
  components      JSONB                             -- {"gps":"ok","mpu6050":"warning",...}
);

CREATE TABLE drivers (
  id              TEXT PRIMARY KEY,                 -- 'D-CAI-001'
  governorate_id  CHAR(3) NOT NULL REFERENCES governorates(id),
  full_name       TEXT NOT NULL,
  phone           TEXT NOT NULL,
  license_number  TEXT NOT NULL UNIQUE,
  license_expiry  DATE NOT NULL,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
  -- NOTE: no vehicle_id here. Drivers are linked to vehicles only through trips.
);

CREATE TABLE trips (
  id              TEXT PRIMARY KEY,                 -- 'T-000123'
  governorate_id  CHAR(3) NOT NULL REFERENCES governorates(id),
  vehicle_id      TEXT NOT NULL REFERENCES vehicles(id),
  driver_id       TEXT NOT NULL REFERENCES drivers(id),
  route_id        TEXT NOT NULL REFERENCES routes(id),
  start_time      TIMESTAMPTZ NOT NULL,
  end_time        TIMESTAMPTZ,
  status          TEXT NOT NULL CHECK (status IN ('active', 'completed', 'cancelled')),
  CHECK (end_time IS NULL OR end_time > start_time)
);
-- a vehicle, and a driver, can have at most one active trip at a time
CREATE UNIQUE INDEX one_active_trip_per_vehicle ON trips (vehicle_id) WHERE status = 'active';
CREATE UNIQUE INDEX one_active_trip_per_driver  ON trips (driver_id)  WHERE status = 'active';
CREATE INDEX trips_vehicle_time_idx ON trips (vehicle_id, start_time DESC);

-- ---------- Telemetry ----------
CREATE TABLE gps_logs (
  id          BIGSERIAL PRIMARY KEY,
  vehicle_id  TEXT NOT NULL REFERENCES vehicles(id),
  trip_id     TEXT REFERENCES trips(id),
  recorded_at TIMESTAMPTZ NOT NULL,                 -- device RTC time
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),   -- differs when replayed from the SD buffer
  position    GEOGRAPHY(POINT, 4326) NOT NULL,
  speed_kmh   REAL,
  heading     REAL,
  satellites  SMALLINT,
  hdop        REAL,
  acc         REAL[3],                              -- AccX, AccY, AccZ (g)
  gyro        REAL[3],                              -- GyroX, GyroY, GyroZ (°/s)
  matched_segment_id TEXT REFERENCES road_segments(id)
);
CREATE INDEX gps_logs_vehicle_time_idx ON gps_logs (vehicle_id, recorded_at DESC);

-- ---------- Unified events / violations ----------
CREATE TABLE events (
  id              TEXT PRIMARY KEY,                 -- 'EV-00001'
  governorate_id  CHAR(3) NOT NULL REFERENCES governorates(id),
  type            TEXT NOT NULL CHECK (type IN (
                    'sudden_acceleration','sudden_braking','sudden_left_turn','sudden_right_turn',
                    'speeding','route_deviation','possible_rollover',
                    'gps_lost','device_offline','sensor_missing','comm_failure')),
  category        TEXT NOT NULL CHECK (category IN ('behavior','road','emergency','device')),
  vehicle_id      TEXT NOT NULL REFERENCES vehicles(id),
  trip_id         TEXT REFERENCES trips(id),
  driver_id       TEXT REFERENCES drivers(id),      -- copied from the trip AT EVENT TIME
  route_id        TEXT REFERENCES routes(id),
  road_id         TEXT REFERENCES roads(id),
  segment_id      TEXT REFERENCES road_segments(id),
  occurred_at     TIMESTAMPTZ NOT NULL,
  location        GEOGRAPHY(POINT, 4326),
  severity        TEXT NOT NULL CHECK (severity IN ('low','medium','high','critical')),
  source          TEXT NOT NULL,                    -- behavior_model / speed_engine / ...
  status          TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','under_review','resolved')),
  details         JSONB NOT NULL DEFAULT '{}'       -- confidence, speed/limit, distance, sensor readings...
);
CREATE INDEX events_gov_time_idx ON events (governorate_id, occurred_at DESC);
CREATE INDEX events_vehicle_idx  ON events (vehicle_id, occurred_at DESC);
CREATE INDEX events_segment_idx  ON events (segment_id, occurred_at DESC);   -- road monitoring map counts

-- Road monitoring map: counts per segment come from the events table, e.g.
-- SELECT segment_id,
--        count(*) FILTER (WHERE type = 'speeding')                    AS speeding,
--        count(*) FILTER (WHERE category = 'behavior')                AS behavior,
--        count(*) FILTER (WHERE type = 'route_deviation')             AS deviation,
--        count(*) FILTER (WHERE type = 'possible_rollover')           AS emergency,
--        count(*) FILTER (WHERE category <> 'device')                 AS total
-- FROM events
-- WHERE segment_id = ANY(:pilot_segments) AND occurred_at BETWEEN :from AND :to
--   AND governorate_id = :caller_gov            -- omitted for a super admin
-- GROUP BY segment_id;

CREATE TABLE event_notes (
  id        BIGSERIAL PRIMARY KEY,
  event_id  TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  admin_id  UUID REFERENCES admins(id),
  text      TEXT NOT NULL,
  at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- AI model evaluation ----------
CREATE TABLE model_metrics (
  id               BIGSERIAL PRIMARY KEY,
  model            TEXT NOT NULL,                   -- 'behavior'
  model_version    TEXT NOT NULL,
  evaluated_at     DATE,
  dataset          TEXT,
  accuracy         REAL, precision REAL, recall REAL, f1 REAL,
  labels           TEXT[] NOT NULL,
  confusion_matrix INT[][] NOT NULL,
  imported_by      UUID REFERENCES admins(id),
  imported_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Governorate isolation in the database itself ----------
-- The API sets the caller's scope at the start of each request:
--   SET LOCAL app.gov = 'DAK';   -- or '' for a super admin
-- Row-level security then filters every query, even if a developer forgets a WHERE clause.
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
CREATE POLICY gov_isolation ON vehicles
  USING (current_setting('app.gov', true) = '' OR governorate_id = current_setting('app.gov', true));
-- Repeat the same policy for drivers, trips, roads, road_segments, routes, events, gps_logs (via vehicle).

-- ---------- Map matching example (step 2 of speed monitoring) ----------
-- SELECT s.id, l.limit_kmh, l.verified, ST_Distance(s.geometry, :p) AS dist_m
-- FROM road_segments s
-- JOIN segment_speed_limits l ON l.segment_id = s.id AND l.vehicle_type = :vehicle_type
-- WHERE s.active AND ST_DWithin(s.geometry, :p, 30)        -- 30 m = mapMatchMaxDistanceM
-- ORDER BY dist_m LIMIT 1;
