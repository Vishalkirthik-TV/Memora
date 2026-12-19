"""A fresh patient login authorizes exactly one manual sync."""
import json
import os
import sqlite3
import uuid
from datetime import datetime
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from . import cloud_photos, vision


def require_client(request: Request):
    # A plain cross-site form must never be able to initiate an upload.
    if request.headers.get("x-neo-client") != "companion":
        raise HTTPException(403, "Open Cloud sync from NeoMemory.")


router = APIRouter(prefix="/api/cloud", dependencies=[Depends(require_client)])


def api_url():
    url = os.environ.get("NEOMEMORY_API_URL", "http://127.0.0.1:4000").rstrip("/")
    target = urlparse(url)
    if target.scheme != "https" and not (target.scheme == "http" and target.hostname in {"127.0.0.1", "localhost"}):
        raise HTTPException(503, "Use HTTPS for a remote NeoMemory API.")
    return url


async def call(path, token=None, data=None):
    headers = {"Authorization": token} if token else {}
    try:
        async with httpx.AsyncClient(timeout=45, trust_env=False) as client:
            response = await client.request("POST" if data is not None else "GET", api_url() + path,
                                            headers=headers, json=data)
        result = {} if response.status_code == 204 else response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, "Cannot reach the NeoMemory account server. Check your connection and retry.")
    if not response.is_success:
        raise HTTPException(response.status_code, result.get("error", "Account request failed."))
    return result


class Credentials(BaseModel):
    email: str
    password: str
    sharePhotos: bool = False
    enrollFaces: bool = False


def created(row):
    return int(datetime.fromisoformat(row["created_at"].replace("Z", "+00:00")).timestamp() * 1000)


def outgoing(conn):
    people, memories, changes = [], [], []
    skipped = 0
    for p in conn.execute("SELECT * FROM profiles WHERE is_self=0"):
        if not p["phone"]:
            skipped += 1
            continue
        ref = "neo-" + p["id"]
        if p["cloud_id"]:
            ref = "cloud-person:" + p["cloud_id"]
            edits = {key: p[key] for key in ("phone", "birthday") if p[key] != p["synced_" + key]}
            if edits:
                changes.append(dict(id=p["cloud_id"], previousPhone=p["synced_phone"],
                                    previousBirthday=p["synced_birthday"], **edits))
        else:
            people.append(dict(clientId=ref, name=p["name"], phone=p["phone"], relationship=p["relationship"],
                               birthday=p["birthday"], conversationStarters=json.loads(p["conversation_starters"]),
                               createdAt=created(p)))
        # Only approved facts are in this table. Pending suggestions never leave the machine.
        for fact in conn.execute("SELECT * FROM facts WHERE profile_id=? AND cloud_id IS NULL", (p["id"],)):
            text = fact["display_text"]
            memories.append(dict(clientId="neo-" + fact["id"], title=text[:140], detail=text,
                                 triggerPhrase=", ".join(json.loads(fact["trigger_keywords"])),
                                 personRef=ref, createdAt=created(fact)))
    return dict(people=people, memories=memories, profileChanges=changes), skipped


def apply_snapshot(conn, snapshot):
    profiles = {}
    changed = 0
    pending_faces = 0
    # Self has no contact phone and is never published as a familiar person.
    patient = snapshot.get("patient")
    if patient:
        selves = conn.execute("SELECT * FROM profiles WHERE is_self=1").fetchall()
        if len(selves) > 1 or (selves and selves[0]["cloud_id"] not in (None, patient["id"])):
            raise HTTPException(409, "Check the patient profile. Exactly one local Self profile can be linked.")
        values = (patient["id"], patient["name"], patient["relationship"], patient["birthday"])
        if not selves:
            conn.execute("INSERT INTO profiles(cloud_id,name,relationship,birthday,id,is_self) VALUES (?,?,?,?,?,1)",
                         (*values, str(uuid.uuid4())))
            changed += 1
        elif tuple(selves[0][k] for k in ("cloud_id", "name", "relationship", "birthday")) != values:
            conn.execute("UPDATE profiles SET cloud_id=?,name=?,relationship=?,birthday=? WHERE is_self=1", values)
            changed += 1
        if not selves or not selves[0]["embeddings"]:
            pending_faces += 1
    for p in snapshot["people"]:
        phone = p.get("phone")
        if not phone:
            continue
        local = conn.execute("SELECT * FROM profiles WHERE is_self=0 AND cloud_id=?", (p["id"],)).fetchone()
        if not local:
            local = conn.execute("SELECT * FROM profiles WHERE is_self=0 AND phone=? AND cloud_id IS NULL",
                                 (phone,)).fetchone()
        pid = local["id"] if local else str(uuid.uuid4())
        values = (p["name"], p["relationship"], phone, p.get("birthday"),
                  json.dumps(p.get("conversationStarters") or []), p["id"], phone, p.get("birthday"))
        if local:
            old = tuple(local[k] for k in ("name", "relationship", "phone", "birthday", "conversation_starters",
                                           "cloud_id", "synced_phone", "synced_birthday"))
            if old != values:
                conn.execute("""UPDATE profiles SET name=?, relationship=?, phone=?, birthday=?,
                             conversation_starters=?, cloud_id=?, synced_phone=?, synced_birthday=? WHERE id=?""",
                             (*values, pid))
                changed += 1
        else:
            conn.execute("""INSERT INTO profiles(name, relationship, phone, birthday, conversation_starters,
                         cloud_id, synced_phone, synced_birthday, id) VALUES (?,?,?,?,?,?,?,?,?)""", (*values, pid))
            changed += 1
        profiles[p["id"]] = pid
        if not local or not local["embeddings"]:
            pending_faces += 1

    for memory in snapshot["memories"]:
        pid = profiles.get(memory.get("personId"))
        if not pid:
            continue
        local = conn.execute("SELECT * FROM facts WHERE cloud_id=?", (memory["id"],)).fetchone()
        source = memory.get("clientId") or ""
        if not local and source.startswith("neo-"):
            local = conn.execute("SELECT * FROM facts WHERE id=? AND cloud_id IS NULL AND profile_id=?",
                                 (source[4:], pid)).fetchone()
        words = [w.strip().lower() for w in memory["triggerPhrase"].split(",") if w.strip()]
        values = (pid, memory["detail"] or memory["title"], json.dumps(words), memory["id"])
        if local:
            if tuple(local[k] for k in ("profile_id", "display_text", "trigger_keywords", "cloud_id")) != values:
                conn.execute("""UPDATE facts SET photo_id=CASE WHEN profile_id=? THEN photo_id END,
                             profile_id=?, display_text=?, trigger_keywords=?, cloud_id=? WHERE id=?""",
                             (pid, *values, local["id"]))
                changed += 1
        else:
            conn.execute("""INSERT INTO facts(profile_id,display_text,trigger_keywords,cloud_id,id)
                         VALUES (?,?,?,?,?)""", (*values, str(uuid.uuid4())))
            changed += 1
    return changed, pending_faces


@router.post("/sync")
async def sync(request: Request, credentials: Credentials):
    state = request.app.state
    if getattr(state, "cloud_busy", False):
        raise HTTPException(409, "A sync is already running. Please wait.")
    state.cloud_busy = True
    try:
        grant = await call("/api/auth/extension/login", data=credentials.model_dump(include={"email", "password"}))
        user_id = grant["user"]["id"]
        token = "Bearer " + grant["token"]
        conn = state.db
        owner = conn.execute("SELECT user_id FROM cloud_owner").fetchone()
        if owner and owner["user_id"] != user_id:
            raise HTTPException(409, "This computer is linked to another account. Sign in with the original account.")
        payload, skipped = outgoing(conn)
        text_payload = payload.copy()
        skipped_photos = cloud_photos.attach_uploads(state, payload) if credentials.sharePhotos else 0
        sending = any(payload.values())
        if sending:
            # Bind before uploading. A lost response must not permit reuse with another account.
            with conn:
                conn.execute("INSERT OR IGNORE INTO cloud_owner VALUES(1,?)", (user_id,))
        before = conn.total_changes
        snapshot = await call("/api/extension/sync", token, payload)
        if conn.total_changes != before and outgoing(conn)[0] != text_payload:
            raise HTTPException(409, "Local records changed during sync. Retry to pick up the changes.")
        with conn:
            changed, pending = apply_snapshot(conn, snapshot)
            if changed:
                conn.execute("INSERT OR IGNORE INTO cloud_owner VALUES(1,?)", (user_id,))
        if credentials.sharePhotos or credentials.enrollFaces:
            photos_changed, failures = await cloud_photos.download(
                state, snapshot, credentials.enrollFaces, credentials.sharePhotos)
            skipped_photos += failures
            changed += photos_changed + snapshot.get("uploadedPhotos", 0)
            pending = conn.execute("SELECT count(*) FROM profiles WHERE cloud_id IS NOT NULL AND length(embeddings)=0").fetchone()[0]
        if changed:
            state.index = vision.build_index(conn)
        linked = {p["id"] for p in snapshot["people"] if p.get("phone")}
        return dict(changed=changed, skipped=skipped + sum(not p.get("phone") for p in snapshot["people"]),
                    pendingFaces=pending, skippedPhotos=skipped_photos,
                    empty=not (sending or linked or snapshot.get("patient")))
    except sqlite3.IntegrityError:
        raise HTTPException(409, "A phone number conflicts with an existing profile. Check People and retry.")
    except (KeyError, TypeError, ValueError):
        raise HTTPException(502, "The server returned incomplete sync data. Your local records were kept.")
    finally:
        state.cloud_busy = False
