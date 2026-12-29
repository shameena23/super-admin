"""SQL for admin_panel_configs. Every statement is filtered by company_id."""


class Repository:
    def __init__(self, connection):
        self.connection = connection

    def _run(self, sql, args):
        with self.connection.cursor() as cursor:
            cursor.execute(sql, args)
            return list(cursor.fetchall()) if cursor.description else cursor.rowcount

    def all(self, company_id):
        return self._run(
            "SELECT * FROM admin_panel_configs WHERE company_id=%s "
            "ORDER BY panel_type, group_id", (company_id,))

    def get(self, company_id, config_id):
        rows = self._run(
            "SELECT * FROM admin_panel_configs WHERE company_id=%s AND id=%s",
            (company_id, config_id))
        return rows[0] if rows else None

    def group_exists(self, company_id, group_id):
        # Read-only check against the company_management table.
        return bool(self._run(
            "SELECT id FROM `groups` WHERE company_id=%s AND id=%s", (company_id, group_id)))

    def upsert(self, row):
        # The primary key is derived from company_id, so a conflict is always the
        # same company's panel. is_published and created_at are left unchanged.
        columns = ", ".join(row)
        slots = ", ".join(["%s"] * len(row))
        changed = ("template", "branding_json", "sidebar_json", "widgets_json",
                   "resources_json", "updated_at")
        updates = ", ".join(f"{c}=VALUES({c})" for c in changed)
        self._run(f"INSERT INTO admin_panel_configs ({columns}) VALUES ({slots}) "
                  f"ON DUPLICATE KEY UPDATE {updates}", tuple(row.values()))

    def publish(self, company_id, config_id, now):
        self._run(
            "UPDATE admin_panel_configs SET is_published=1, updated_at=%s "
            "WHERE company_id=%s AND id=%s", (now, company_id, config_id))

    def delete(self, company_id, config_id):
        return self._run(
            "DELETE FROM admin_panel_configs WHERE company_id=%s AND id=%s",
            (company_id, config_id))
