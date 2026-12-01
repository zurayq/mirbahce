CREATE TABLE IF NOT EXISTS admins (
 id CHAR(36) PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE, password_hash VARCHAR(180) NOT NULL, created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3)
);
CREATE TABLE IF NOT EXISTS sessions (
 token CHAR(64) PRIMARY KEY, admin_id CHAR(36) NOT NULL, expires_at DATETIME(3) NOT NULL, INDEX (expires_at),
 FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS rate_limits (
 bucket CHAR(64) NOT NULL, window_start BIGINT UNSIGNED NOT NULL, hits INT UNSIGNED NOT NULL, PRIMARY KEY (bucket,window_start), INDEX (window_start)
);
CREATE TABLE IF NOT EXISTS site (
 id TINYINT PRIMARY KEY, data JSON NOT NULL, updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
);
CREATE TABLE IF NOT EXISTS categories (
 id CHAR(36) PRIMARY KEY, slug VARCHAR(180) NOT NULL UNIQUE, parent_id CHAR(36) NULL, position INT NOT NULL DEFAULT 0, published BOOLEAN NOT NULL DEFAULT TRUE, data JSON NOT NULL,
 FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL, INDEX (published,position)
);
CREATE TABLE IF NOT EXISTS products (
 id CHAR(36) PRIMARY KEY, slug VARCHAR(180) NOT NULL UNIQUE, category_id CHAR(36) NULL,
 status ENUM('published','hidden','archived') NOT NULL DEFAULT 'hidden', featured BOOLEAN NOT NULL DEFAULT FALSE,
 price DECIMAL(12,2) NULL, discount_price DECIMAL(12,2) NULL, price_visible BOOLEAN NOT NULL DEFAULT FALSE,
 data JSON NOT NULL, created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL, INDEX (status,featured), INDEX (category_id,status)
);
CREATE TABLE IF NOT EXISTS campaigns (
 id CHAR(36) PRIMARY KEY, enabled BOOLEAN NOT NULL, kind ENUM('percent','fixed') NOT NULL, amount DECIMAL(12,2) NOT NULL,
 starts_at DATETIME NOT NULL, ends_at DATETIME NOT NULL, data JSON NOT NULL, INDEX (enabled,starts_at,ends_at)
);
CREATE TABLE IF NOT EXISTS requests (
 id CHAR(36) PRIMARY KEY, name VARCHAR(160) NOT NULL, company VARCHAR(160) NOT NULL, phone VARCHAR(60) NOT NULL, email VARCHAR(254) NOT NULL, message TEXT NOT NULL,
 status ENUM('new','contacted','quoted','accepted','completed','cancelled') NOT NULL DEFAULT 'new', notes TEXT NOT NULL,
 notification ENUM('disabled','pending','sending','sent','failed') NOT NULL DEFAULT 'disabled', notification_at DATETIME(3) NULL,
 created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), INDEX (created_at), INDEX (status,created_at)
);
CREATE TABLE IF NOT EXISTS request_items (
 request_id CHAR(36) NOT NULL, position SMALLINT UNSIGNED NOT NULL, product_id CHAR(36) NULL,
 name VARCHAR(240) NOT NULL, slug VARCHAR(180) NOT NULL, variant VARCHAR(240) NOT NULL, quantity INT UNSIGNED NOT NULL,
 PRIMARY KEY (request_id,position), FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE,
 FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS price_batches (
 id CHAR(36) PRIMARY KEY, admin_id CHAR(36) NULL, created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), restored_at DATETIME(3) NULL,
 FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS price_changes (
 batch_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL, product_slug VARCHAR(180) NOT NULL,
 old_price DECIMAL(12,2) NOT NULL, new_price DECIMAL(12,2) NOT NULL, old_discount DECIMAL(12,2) NULL, new_discount DECIMAL(12,2) NULL,
 PRIMARY KEY (batch_id,product_id), FOREIGN KEY (batch_id) REFERENCES price_batches(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS media (
 id CHAR(36) PRIMARY KEY, filename VARCHAR(255) NOT NULL, alt VARCHAR(250) NOT NULL, widths JSON NOT NULL, created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), INDEX (created_at)
);
CREATE TABLE IF NOT EXISTS redirects (
 source VARCHAR(500) PRIMARY KEY, target VARCHAR(500) NOT NULL, permanent BOOLEAN NOT NULL DEFAULT TRUE
);
