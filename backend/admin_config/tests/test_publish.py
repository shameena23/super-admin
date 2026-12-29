URL = "/api/admin-config/company-a"


def test_publish_then_active(client, body):
    assert client.post(URL + "/publish", json={"panel_type": "admin"}).status_code == 404
    client.put(URL, json=body)
    assert client.get(URL + "/active").status_code == 404
    assert client.post(URL + "/publish", json={"panel_type": "admin"}).status_code == 200
    assert client.get(URL + "/active").json()["is_published"] is True


def test_department_is_separate(client, body):
    client.put(URL, json=body)
    client.post(URL + "/publish", json={"panel_type": "admin"})
    assert client.get(URL + "/active?group_id=group-1").status_code == 404
    target = {"panel_type": "department", "group_id": "group-1"}
    client.put(URL, json={**body, **target})
    client.post(URL + "/publish", json=target)
    assert client.get(URL + "/active?group_id=group-1").json()["group_id"] == "group-1"


def test_saving_a_published_panel_keeps_it_published(client, body):
    client.put(URL, json=body)
    client.post(URL + "/publish", json={"panel_type": "admin"})
    client.put(URL, json={**body, "template": "classic"})
    assert client.get(URL + "/active").json()["template"] == "classic"
