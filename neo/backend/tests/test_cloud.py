import json

import numpy as np
from fastapi import HTTPException

from app import cloud

headers = {"X-Neo-Client": "companion"}
credentials = {"email": "example@example.org", "password": "synthetic-test-password"}


def sync(client):
    return client.post("/api/cloud/sync", headers=headers, json=credentials)


def test_sign_in_before_sync(client, monkeypatch):
    async def deny(path, token=None, data=None):
        assert path == "/api/auth/extension/login"
        raise HTTPException(403, "Patients only")
    monkeypatch.setattr(cloud, "call", deny)
    assert client.get("/account/").status_code == 200
    assert client.post("/api/cloud/sync", json=credentials).status_code == 403
    assert sync(client).status_code == 403
    assert client.app.state.db.execute("SELECT * FROM cloud_owner").fetchone() is None


def test_sync_both_directions_and_retry(client, monkeypatch):
    db = client.app.state.db
    owner = "patient"
    snapshot = {"people": [], "memories": []}
    sent = []

    async def exchange(path, token=None, data=None):
        if path == "/api/auth/extension/login":
            assert data == credentials
            return {"user": {"id": owner}, "token": "grant"}
        assert path == "/api/extension/sync" and token == "Bearer grant"
        sent.append(data)
        return snapshot
    monkeypatch.setattr(cloud, "call", exchange)
    assert sync(client).json()["empty"]
    assert db.execute("SELECT * FROM cloud_owner").fetchone() is None
    blob = np.ones(512, dtype="<f4").tobytes()
    with db:
        db.execute("INSERT INTO profiles(id,name,relationship,is_self) VALUES ('self','Me','Self',1)")
        db.execute("INSERT INTO profiles(id,name,relationship) VALUES ('old','Old','Friend')")
        db.execute("INSERT INTO profiles(id,name,relationship,embeddings) VALUES ('a','Alex','Friend',?)", (blob,))
        db.execute("INSERT INTO facts(id,profile_id,display_text,trigger_keywords) VALUES ('b','a','Text','[]')")
    assert client.patch("/api/profiles/a", json={"phone": "001 (202) 555-0100"}).status_code == 200
    assert client.patch("/api/profiles/old", json={"phone": "+12025550100"}).status_code == 409
    assert client.patch("/api/profiles/old", json={"phone": "abc"}).status_code == 422
    snapshot["people"] = [
        dict(id="abc", name="Alex", relationship="Friend", phone="+12025550100"),
        dict(id="xyz", name="Sam", relationship="Son", phone="+12025550101")]
    snapshot["memories"] = [
        dict(id="one", clientId="neo-b", personId="abc", detail="Text", triggerPhrase=""),
        dict(id="two", personId="xyz", detail="Bruno is a dog", triggerPhrase="Bruno, dog")]
    result = sync(client).json()
    assert result["changed"] == 4 and result["skipped"] == 1 and result["pendingFaces"] == 1
    assert len(sent[-1]["people"]) == len(sent[-1]["memories"]) == 1
    assert "embeddings" not in json.dumps(sent[-1])
    assert sent[-1]["memories"][0]["personRef"] == "neo-a"
    assert db.execute("SELECT embeddings FROM profiles WHERE id='a'").fetchone()[0] == blob
    assert sync(client).json()["changed"] == 0
    assert not any(sent[-1].values())
    assert db.execute("SELECT count(*) FROM facts").fetchone()[0] == 2
    profile = next(p for p in client.get("/api/profiles").json() if p["name"] == "Sam")
    assert profile["facts"][0]["trigger_keywords"] == ["bruno", "dog"]
    assert profile["embedding_count"] == 0
    monkeypatch.setattr(client.app.state.embedder, "embed", lambda raw: np.ones(512))
    assert client.post("/api/profiles/" + profile["id"] + "/enroll",
                       files={"photos": ("image.jpg", b"test")}).status_code == 200
    assert sync(client).json()["pendingFaces"] == 0
    snapshot["people"][1]["name"] = "Samuel"
    assert sync(client).json()["changed"] == 1
    assert client.patch("/api/profiles/a", json={"birthday": "03-12"}).status_code == 200
    assert cloud.outgoing(db)[0]["profileChanges"][0]["birthday"] == "03-12"
    owner = "another"
    count = len(sent)
    assert sync(client).status_code == 409 and len(sent) == count


def test_incomplete_snapshot_rolls_back(client, monkeypatch):
    async def broken(path, token=None, data=None):
        if token is None:
            return {"user": {"id": "patient"}, "token": "grant"}
        return {"people": [dict(id="a", name="Alex", relationship="Friend", phone="+12025550100")]}
    monkeypatch.setattr(cloud, "call", broken)
    assert sync(client).status_code == 502
    assert client.get("/api/profiles").json() == []


def test_photo_consent_and_retries(client, monkeypatch):
    from io import BytesIO
    from PIL import Image
    from app import cloud_photos
    data = BytesIO()
    Image.new("RGB", (8, 8), "red").save(data, "JPEG")
    photo = data.getvalue()
    calls = []

    async def exchange(path, token=None, data=None):
        if not token:
            assert data == credentials
            return {"user": {"id": "patient"}, "token": "grant"}
        assert not data.get("memoryPhotos")
        return {"people": [dict(id="one", name="Alex", relationship="Friend", phone="+12025550100",
                                photoUrl="https://example.org/face")],
                "memories": [dict(id="two", personId="one", detail="Dog", triggerPhrase="dog",
                                  photoUrl="https://example.org/display")]}

    async def fetch_image(client, url):
        calls.append(url)
        return photo

    monkeypatch.setattr(cloud, "call", exchange)
    monkeypatch.setattr(cloud_photos, "fetch_image", fetch_image)
    monkeypatch.setattr(client.app.state.embedder, "detect_embeddings", lambda data: [np.ones(512)])
    assert sync(client).json()["pendingFaces"] == 1
    assert not calls
    for expected in [2, 0]:
        result = client.post("/api/cloud/sync", headers=headers,
                             json=dict(**credentials, sharePhotos=True, enrollFaces=True)).json()
        assert result["changed"] == expected and result["pendingFaces"] == 0
    assert len(calls) == 2
    profile = client.get("/api/profiles").json()[0]
    assert profile["facts"][0]["photo_id"] == profile["photos"][0]["id"]
    assert len(profile["photos"]) == 1
    assert client.post("/api/profiles/" + profile["id"] + "/facts", json={
        "display_text": "Local memory", "photo_id": profile["photos"][0]["id"]}).status_code == 201
    payload = {}
    assert cloud_photos.attach_uploads(client.app.state, payload) == 0
    assert len(payload["memoryPhotos"]) == 1


def test_patient_self_sync_requires_enrollment_consent(client, monkeypatch):
    from app import cloud_photos
    patient = dict(id="p", name="Patient", relationship="Self", birthday="1940-10-02",
                   portraitRevision="first", photoUrl="https://example.org/private")
    async def exchange(path, token=None, data=None):
        if not token:
            return {"user": {"id": "p"}, "token": "grant"}
        assert not data["people"]
        return {"patient": patient, "people": [], "memories": []}
    async def fetch_image(client, url):
        return b"portrait"

    monkeypatch.setattr(cloud, "call", exchange)
    monkeypatch.setattr(cloud_photos, "fetch_image", fetch_image)
    monkeypatch.setattr(client.app.state.embedder, "detect_embeddings", lambda data: [np.ones(512)])
    assert sync(client).json()["pendingFaces"] == 1
    for expected in (1, 0):
        result = client.post("/api/cloud/sync", headers=headers, json=dict(**credentials, enrollFaces=True)).json()
        assert result["changed"] == expected and result["pendingFaces"] == 0
    patient["portraitRevision"] = "second"
    assert client.post("/api/cloud/sync", headers=headers, json=dict(**credentials, enrollFaces=True)).json()["changed"] == 1
    profile, = client.get("/api/profiles").json()
    assert profile["is_self"] and profile["embedding_count"] == 1
