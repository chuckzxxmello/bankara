-- Expand currency constraints without dropping existing financial rows.
CREATE TABLE accounts_next (
  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, institution TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('bank','digital_bank','wallet','cash','savings','investment','other')),
  currency TEXT NOT NULL CHECK(currency IN ('PHP','USD','GBP','CHF','EUR','JPY')),
  opening_minor INTEGER NOT NULL CHECK(typeof(opening_minor)='integer' AND opening_minor BETWEEN -1000000000000 AND 1000000000000),
  created_at TEXT NOT NULL, UNIQUE(id,currency)
);
INSERT INTO accounts_next SELECT id,name,institution,kind,currency,opening_minor,created_at FROM accounts;
CREATE TABLE journal_next (
  id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('income','expense','transfer')),
  currency TEXT NOT NULL CHECK(currency IN ('PHP','USD','GBP','CHF','EUR','JPY')),
  amount_minor INTEGER NOT NULL CHECK(typeof(amount_minor)='integer' AND amount_minor BETWEEN 1 AND 1000000000000),
  source_id TEXT, destination_id TEXT, category TEXT NOT NULL, description TEXT NOT NULL,
  occurred_on TEXT NOT NULL, reference TEXT NOT NULL, created_at TEXT NOT NULL,
  FOREIGN KEY(source_id,currency) REFERENCES accounts_next(id,currency),
  FOREIGN KEY(destination_id,currency) REFERENCES accounts_next(id,currency),
  CHECK((kind='income' AND source_id IS NULL AND destination_id IS NOT NULL)
     OR (kind='expense' AND source_id IS NOT NULL AND destination_id IS NULL)
     OR (kind='transfer' AND source_id IS NOT NULL AND destination_id IS NOT NULL AND source_id<>destination_id))
);
INSERT INTO journal_next SELECT id,kind,currency,amount_minor,source_id,destination_id,category,description,occurred_on,reference,created_at FROM journal;
DROP TABLE journal;
DROP TABLE accounts;
ALTER TABLE accounts_next RENAME TO accounts;
ALTER TABLE journal_next RENAME TO journal;
CREATE INDEX journal_date_idx ON journal(occurred_on);
CREATE INDEX journal_source_idx ON journal(source_id);
CREATE INDEX journal_destination_idx ON journal(destination_id);
CREATE TABLE fx_rates (
  base TEXT NOT NULL CHECK(base IN ('PHP','USD','GBP','CHF','EUR','JPY')),
  quote TEXT NOT NULL CHECK(quote IN ('PHP','USD','GBP','CHF','EUR','JPY')),
  rate TEXT NOT NULL, rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL,
  PRIMARY KEY(base,quote), CHECK(base<>quote)
);
CREATE TABLE spreadsheet_identity (id TEXT PRIMARY KEY NOT NULL);
INSERT INTO spreadsheet_identity VALUES(lower(hex(randomblob(16))));
