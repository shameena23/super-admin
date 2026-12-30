CREATE TABLE IF NOT EXISTS `super_admin_dev`.`subscription_plans` (
  id VARCHAR(36) NOT NULL,
  code VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  is_active TINYINT UNSIGNED NOT NULL DEFAULT 0,
  current_version INT UNSIGNED NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_plan_code (code)
);

CREATE TABLE IF NOT EXISTS `super_admin_dev`.`subscription_plan_versions` (
  plan_id VARCHAR(36) NOT NULL,
  version_no INT UNSIGNED NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  currency CHAR(3) NOT NULL,
  monthly_price DECIMAL(18,4) NOT NULL,
  yearly_price DECIMAL(18,4) NOT NULL,
  trial_days INT UNSIGNED NOT NULL DEFAULT 0,
  max_companies INT UNSIGNED NULL,
  max_employees INT UNSIGNED NULL,
  max_dashboards INT UNSIGNED NULL,
  max_api_endpoints INT UNSIGNED NULL,
  ai_usage_limit BIGINT UNSIGNED NULL,
  template_tier VARCHAR(64) NULL,
  advanced_features JSON NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (plan_id, version_no)
);

CREATE TABLE IF NOT EXISTS `super_admin_dev`.`customer_subscriptions` (
  id VARCHAR(36) NOT NULL,
  customer_id VARCHAR(36) NULL,
  plan_id VARCHAR(36) NOT NULL,
  plan_version INT UNSIGNED NOT NULL,
  status ENUM('pending','trialing','active','past_due','paused','cancelled','expired') NOT NULL,
  billing_cycle ENUM('trial','monthly','yearly') NOT NULL,
  trial_started_at DATETIME(6) NULL,
  trial_ends_at DATETIME(6) NULL,
  period_start DATETIME(6) NOT NULL,
  period_end DATETIME(6) NULL,
  renews_at DATETIME(6) NULL,
  cancel_at_period_end TINYINT UNSIGNED NOT NULL DEFAULT 0,
  cancelled_at DATETIME(6) NULL,
  over_limit_since DATETIME(6) NULL,
  revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_subscription_customer (customer_id),
  KEY ix_subscription_plan (plan_id, plan_version),
  KEY ix_subscription_due (status, period_end)
);

CREATE TABLE IF NOT EXISTS `super_admin_dev`.`subscription_history` (
  id VARCHAR(36) NOT NULL,
  subscription_id VARCHAR(36) NOT NULL,
  customer_id VARCHAR(36) NULL,
  revision BIGINT UNSIGNED NOT NULL,
  event_type VARCHAR(48) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  plan_version INT UNSIGNED NOT NULL,
  status VARCHAR(24) NOT NULL,
  billing_cycle VARCHAR(16) NOT NULL,
  actor_id VARCHAR(36) NULL,
  effective_at DATETIME(6) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_history_revision (subscription_id, revision),
  KEY ix_history_customer (customer_id, effective_at, id)
);

CREATE TABLE IF NOT EXISTS `super_admin_dev`.`subscription_usage` (
  subscription_id VARCHAR(36) NOT NULL,
  customer_id VARCHAR(36) NULL,
  metric VARCHAR(48) NOT NULL,
  period_start DATETIME(6) NOT NULL,
  period_end DATETIME(6) NULL,
  used_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (subscription_id, metric, period_start),
  KEY ix_usage_customer (customer_id, period_start)
);

CREATE TABLE IF NOT EXISTS `super_admin_dev`.`billing_transactions` (
  id VARCHAR(36) NOT NULL,
  subscription_id VARCHAR(36) NOT NULL,
  customer_id VARCHAR(36) NULL,
  plan_id VARCHAR(36) NOT NULL,
  plan_version INT UNSIGNED NOT NULL,
  amount DECIMAL(18,4) NOT NULL,
  currency CHAR(3) NOT NULL,
  billing_cycle ENUM('monthly','yearly') NOT NULL,
  status ENUM('pending','verified','failed','cancelled','refunded') NOT NULL,
  provider VARCHAR(32) NOT NULL DEFAULT 'simulated',
  transaction_ref VARCHAR(128) NOT NULL,
  invoice_ref VARCHAR(128) NULL,
  idempotency_key VARCHAR(128) NOT NULL,
  verified_at DATETIME(6) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_provider_ref (provider, transaction_ref),
  UNIQUE KEY uq_invoice_ref (invoice_ref),
  UNIQUE KEY uq_billing_request (subscription_id, idempotency_key),
  KEY ix_billing_customer (customer_id, created_at, id)
);

CREATE TABLE IF NOT EXISTS `super_admin_dev`.`subscription_notifications` (
  id VARCHAR(36) NOT NULL,
  customer_id VARCHAR(36) NULL,
  company_id VARCHAR(36) NULL,
  subscription_id VARCHAR(36) NOT NULL,
  event_code VARCHAR(64) NOT NULL,
  metric VARCHAR(48) NULL,
  deduplication_key VARCHAR(128) NOT NULL,
  read_at DATETIME(6) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_notice_event (subscription_id, deduplication_key),
  KEY ix_notice_customer (customer_id, read_at, created_at),
  KEY ix_notice_company (company_id, created_at)
);
