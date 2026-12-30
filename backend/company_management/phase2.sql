ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS invite_days INT NOT NULL DEFAULT 7;
ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS notifications_enabled INT NOT NULL DEFAULT 1;
ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS company_status VARCHAR(16) NOT NULL DEFAULT 'active';
ALTER TABLE `groups` ADD COLUMN IF NOT EXISTS role_type VARCHAR(24) NOT NULL DEFAULT 'department_member';
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS role_type VARCHAR(24) NOT NULL DEFAULT 'department_member';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS role_type VARCHAR(24) NOT NULL DEFAULT 'department_member';
