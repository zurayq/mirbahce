CREATE TABLE IF NOT EXISTS inventory_workspace_prices (
  batch_id CHAR(36) NOT NULL,
  product_id CHAR(36) NOT NULL,
  variant VARCHAR(180) NOT NULL DEFAULT '',
  old_price DECIMAL(12,2) NULL,
  new_price DECIMAL(12,2) NULL,
  PRIMARY KEY (batch_id, product_id, variant),
  FOREIGN KEY (batch_id) REFERENCES price_batches(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS storefront_activity (
  day DATE NOT NULL,
  kind VARCHAR(24) NOT NULL,
  subject VARCHAR(180) NOT NULL DEFAULT '',
  hits INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, subject)
);
