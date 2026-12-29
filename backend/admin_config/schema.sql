-- Creates only this module's table. Run against super_admin_dev.
CREATE TABLE IF NOT EXISTS admin_panel_configs (
  id VARCHAR(36) NOT NULL,
  company_id VARCHAR(36) NOT NULL,
  panel_type VARCHAR(20) NOT NULL,
  group_id VARCHAR(36) NULL,
  template VARCHAR(20) NOT NULL,
  branding_json TEXT NOT NULL,
  sidebar_json TEXT NOT NULL,
  widgets_json TEXT NOT NULL,
  resources_json TEXT NOT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_panel (company_id, panel_type, group_id)
) DEFAULT CHARSET=utf8mb4;
