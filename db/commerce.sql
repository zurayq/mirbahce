CREATE TABLE IF NOT EXISTS app_migrations (name VARCHAR(90) PRIMARY KEY);
CREATE TABLE IF NOT EXISTS site_drafts (admin_id CHAR(36) PRIMARY KEY, data JSON NOT NULL, updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3));
CREATE TABLE IF NOT EXISTS site_versions (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, admin_id CHAR(36) NOT NULL, data JSON NOT NULL, created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3));
CREATE TABLE IF NOT EXISTS commerce_feed_status (id TINYINT PRIMARY KEY,item_count INT UNSIGNED NOT NULL,generated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3));
CREATE TABLE IF NOT EXISTS commerce_settings (
 id TINYINT PRIMARY KEY, data JSON NOT NULL
);
CREATE TABLE IF NOT EXISTS inventory (
 product_id CHAR(36) NOT NULL, variant VARCHAR(180) NOT NULL,
 quantity INT UNSIGNED NULL, threshold INT UNSIGNED NOT NULL, tracking BOOLEAN NOT NULL,
 exact_public BOOLEAN NOT NULL, PRIMARY KEY(product_id,variant),
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS commerce_orders (
 id CHAR(36) PRIMARY KEY, fingerprint CHAR(64) NOT NULL, locale VARCHAR(5) NOT NULL,
 status VARCHAR(20) NOT NULL DEFAULT 'pending', paid BOOLEAN NOT NULL DEFAULT FALSE,
 email VARCHAR(254) NOT NULL, snapshot JSON NOT NULL, notes TEXT NOT NULL,
 created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), INDEX(status,created_at)
);
CREATE TABLE IF NOT EXISTS inventory_history (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, product_id CHAR(36) NOT NULL, variant VARCHAR(180) NOT NULL,
 old_quantity INT UNSIGNED NULL, new_quantity INT UNSIGNED NULL,
 cause VARCHAR(20) NOT NULL, order_id CHAR(36), admin_id CHAR(36) NOT NULL,
 created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), INDEX(product_id,variant,created_at)
);
CREATE TABLE IF NOT EXISTS commerce_order_events (
 order_id CHAR(36) NOT NULL, status VARCHAR(20) NOT NULL, admin_id CHAR(36),
 created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY(order_id,status),
 FOREIGN KEY(order_id) REFERENCES commerce_orders(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS commerce_mail (
 order_id CHAR(36) NOT NULL, event VARCHAR(20) NOT NULL, recipient VARCHAR(12) NOT NULL,
 state VARCHAR(15) NOT NULL DEFAULT 'pending', attempts INT NOT NULL DEFAULT 0,
 updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 PRIMARY KEY(order_id,event,recipient), FOREIGN KEY(order_id) REFERENCES commerce_orders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS restock_alerts (
 id CHAR(36) PRIMARY KEY, product_id CHAR(36) NOT NULL, variant VARCHAR(180) NOT NULL,
 email VARCHAR(254) NOT NULL, locale VARCHAR(5) NOT NULL, state VARCHAR(15) NOT NULL DEFAULT 'pending',
 attempts INT UNSIGNED NOT NULL DEFAULT 0,
 expires_at DATETIME(3) NOT NULL, updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE KEY restock_recipient (product_id,variant,email), INDEX restock_due (state,expires_at,updated_at),
 FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS restock_manual_alerts (
 id CHAR(36) PRIMARY KEY, product_id CHAR(36) NOT NULL, variant VARCHAR(180) NOT NULL,
 channel ENUM('email','phone') NOT NULL, recipient VARCHAR(254) NOT NULL, locale VARCHAR(5) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), expires_at DATETIME(3) NOT NULL,
 UNIQUE KEY restock_manual_recipient (product_id,variant,channel,recipient), INDEX restock_manual_expiry (expires_at),
 FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);
