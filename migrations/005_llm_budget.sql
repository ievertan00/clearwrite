-- Reservations are committed before outbound calls; failed requests are not refunded.
CREATE TABLE IF NOT EXISTS llm_budget_daily (
  day TEXT PRIMARY KEY,
  calls INTEGER NOT NULL CHECK (calls >= 0),
  units INTEGER NOT NULL CHECK (units >= 0)
);
