CREATE TABLE accounts (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  institution TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('bank','digital_bank','wallet','cash','savings','investment','other')),
  currency TEXT NOT NULL CHECK (currency IN ('PHP','USD','EUR','JPY')),
  opening_minor INTEGER NOT NULL CHECK (typeof(opening_minor) = 'integer' AND opening_minor BETWEEN -1000000000000 AND 1000000000000),
  created_at TEXT NOT NULL,
  UNIQUE (id, currency)
);
CREATE TABLE journal (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('income','expense','transfer')),
  currency TEXT NOT NULL CHECK (currency IN ('PHP','USD','EUR','JPY')),
  amount_minor INTEGER NOT NULL CHECK (typeof(amount_minor) = 'integer' AND amount_minor BETWEEN 1 AND 1000000000000),
  source_id TEXT,
  destination_id TEXT,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  occurred_on TEXT NOT NULL,
  reference TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (source_id,currency) REFERENCES accounts(id,currency),
  FOREIGN KEY (destination_id,currency) REFERENCES accounts(id,currency),
  CHECK ((kind = 'income' AND source_id IS NULL AND destination_id IS NOT NULL)
      OR (kind = 'expense' AND source_id IS NOT NULL AND destination_id IS NULL)
      OR (kind = 'transfer' AND source_id IS NOT NULL AND destination_id IS NOT NULL AND source_id <> destination_id))
);
CREATE INDEX journal_date_idx ON journal(occurred_on);
CREATE INDEX journal_source_idx ON journal(source_id);
CREATE INDEX journal_destination_idx ON journal(destination_id);
CREATE TABLE audit_events (
  id TEXT PRIMARY KEY NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  new_value TEXT NOT NULL,
  created_at TEXT NOT NULL
);
