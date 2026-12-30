import json
from uuid import uuid4

from fastapi import HTTPException


def reject(code, status=409):
    raise HTTPException(status, code)


def snapshot(store, plan_id, version):
    row = store.one("SELECT * FROM subscription_plan_versions WHERE plan_id=%s AND version_no=%s",
                    plan_id, version)
    if not row:
        reject("INVALID_SUBSCRIPTION")
    features = row["advanced_features"]
    if isinstance(features, (bytes, str)):
        row["advanced_features"] = json.loads(features)
    return row


def detail(store, plan_id, *, admin=False, lock=False):
    row = store.one("SELECT * FROM subscription_plans WHERE id=%s" +
                    (" FOR UPDATE" if lock else ""), plan_id)
    if not row or (not admin and not row["is_active"]):
        reject("PLAN_NOT_FOUND", 404)
    return {**row, "terms":snapshot(store, row["id"], row["current_version"])}


def listing(store, *, admin=False):
    rows = store.rows("SELECT id FROM subscription_plans " +
                      ("" if admin else "WHERE is_active=1 ") + "ORDER BY code")
    return [detail(store, row["id"], admin=admin) for row in rows]


def publish(store, data, plan_id=None):
    if plan_id is None:
        plan_id = str(uuid4())
        version = 1
        store.insert("subscription_plans", id=plan_id, code=data.code,
                     name=data.name, is_active=False)
    else:
        current = detail(store, plan_id, admin=True, lock=True)
        if data.expected_version != current["current_version"]:
            reject("PLAN_VERSION_CONFLICT")
        version = data.expected_version + 1
    values = data.model_dump(exclude={"code","name","expected_version","is_active"})
    values["advanced_features"] = json.dumps(values["advanced_features"], sort_keys=True)
    store.insert("subscription_plan_versions", plan_id=plan_id, version_no=version,
                 display_name=data.name, **values)
    store.run("UPDATE subscription_plans SET name=%s, is_active=%s, current_version=%s WHERE id=%s",
              data.name, data.is_active, version, plan_id)
    return detail(store, plan_id, admin=True)


def archive(store, plan_id, expected_version):
    current = detail(store, plan_id, admin=True, lock=True)
    if current["current_version"] != expected_version:
        reject("PLAN_VERSION_CONFLICT")
    if current["is_active"]:
        store.run("UPDATE subscription_plans SET is_active=0 WHERE id=%s", plan_id)
    return {"id":plan_id, "is_active":False}
