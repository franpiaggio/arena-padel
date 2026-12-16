CREATE TABLE relay_rooms (
  code TEXT PRIMARY KEY,
  host_key TEXT NOT NULL,
  guest_key TEXT,
  host_seen INTEGER NOT NULL,
  guest_seen INTEGER,
  expires INTEGER NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX relay_expiry ON relay_rooms (expires);
--> statement-breakpoint
CREATE TABLE relay_packets (
  code TEXT NOT NULL REFERENCES relay_rooms(code) ON DELETE CASCADE,
  sender INTEGER NOT NULL,
  seq INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(code, sender, seq)
) WITHOUT ROWID;
