CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;
CREATE TABLE start_points (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  building TEXT NOT NULL,
  floor TEXT NOT NULL,
  active INTEGER NOT NULL CHECK(active IN (0, 1)),
  approved INTEGER NOT NULL CHECK(approved IN (0, 1)),
  revision INTEGER NOT NULL DEFAULT 1
) STRICT;
CREATE TABLE destinations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  room TEXT NOT NULL,
  floor TEXT NOT NULL,
  keywords TEXT NOT NULL,
  landmark TEXT NOT NULL,
  at_start TEXT REFERENCES start_points(id),
  active INTEGER NOT NULL CHECK(active IN (0, 1)),
  revision INTEGER NOT NULL DEFAULT 1
) STRICT;
CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE routes (
  id TEXT PRIMARY KEY,
  start_id TEXT NOT NULL REFERENCES start_points(id),
  target_id TEXT NOT NULL REFERENCES destinations(id),
  revision INTEGER NOT NULL DEFAULT 1,
  published_version INTEGER,
  step_free INTEGER NOT NULL DEFAULT 0 CHECK(step_free IN (0, 1)),
  published_at INTEGER,
  published_by TEXT,
  UNIQUE(start_id, target_id)
) STRICT;
CREATE TABLE steps (
  route_id TEXT NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK(stage IN ('draft', 'live')),
  position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 5),
  photo_id TEXT REFERENCES photos(id),
  alt TEXT NOT NULL,
  instruction TEXT NOT NULL,
  PRIMARY KEY(route_id, stage, position)
) STRICT;
CREATE INDEX steps_photo ON steps(photo_id, stage);
CREATE INDEX routes_target ON routes(target_id);
CREATE TABLE admins (
  username TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0, 1))
) STRICT;
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  username TEXT NOT NULL REFERENCES admins(username) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  expires INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_expiry ON sessions(expires);
CREATE TABLE login_limits (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires INTEGER NOT NULL
) STRICT;
