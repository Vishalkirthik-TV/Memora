"""Optional display photo exchange and local-only face enrollment."""
import base64
import uuid

import httpx
from starlette.concurrency import run_in_threadpool

from . import photos
from .embedder import pack_embeddings


def attach_uploads(state, payload):
    # Leave room for text and JSON within the shared API request limit.
    remaining = 2_400_000
    skipped = 0
    uploads = []
    for row in state.db.execute("""SELECT f.id, f.photo_id FROM facts f JOIN profiles p ON p.id=f.profile_id
                                   WHERE f.photo_id IS NOT NULL AND NOT f.photo_shared
                                   AND NOT p.is_self AND p.phone IS NOT NULL"""):
        try:
            jpeg = photos.photo_path(state.photos_dir, row["photo_id"]).read_bytes()
        except OSError:
            skipped += 1
            continue
        if len(jpeg) > remaining or len(uploads) >= 50:
            skipped += 1
            continue
        uploads.append(dict(clientId="neo-" + row["id"], jpeg=base64.b64encode(jpeg).decode("ascii")))
        remaining -= len(jpeg)
    payload["memoryPhotos"] = uploads
    return skipped


async def fetch_image(client, url):
    if not url.startswith("https://"):
        raise ValueError("Expected a private HTTPS photo URL")
    async with client.stream("GET", url) as response:
        response.raise_for_status()
        data = bytearray()
        async for chunk in response.aiter_bytes():
            data.extend(chunk)
            if len(data) > 8 * 1024 * 1024:
                raise ValueError("Photo too large")
        return bytes(data)


async def download(state, snapshot, enroll, display):
    conn = state.db
    failures = changed = 0
    async with httpx.AsyncClient(timeout=12, trust_env=False) as client:
        candidates = snapshot["people"] + ([snapshot["patient"]] if snapshot.get("patient") else [])
        for p in candidates if enroll else ():
            row = conn.execute("SELECT id,embeddings,portrait_revision FROM profiles WHERE cloud_id=?",
                               (p["id"],)).fetchone()
            revision = p.get("portraitRevision")
            if not row or not p.get("photoUrl"):
                continue
            if row["embeddings"] and (not revision or revision == row["portrait_revision"]):
                continue
            try:
                data = await fetch_image(client, p["photoUrl"])
                faces = await run_in_threadpool(state.embedder.detect_embeddings, data)
                if len(faces) != 1:
                    raise ValueError("Expected a single face")
                with conn:
                    # Keep existing local samples on first link. Refresh the account
                    # sample on subsequent changes without duplicating it on retries.
                    blob = row["embeddings"]
                    local_samples = blob[512 * 4:] if row["portrait_revision"] else blob
                    changed += conn.execute("UPDATE profiles SET embeddings=?,portrait_revision=? WHERE id=?",
                                            (pack_embeddings(faces) + local_samples, revision, row["id"])).rowcount
            except (httpx.HTTPError, ValueError, RuntimeError, OSError):
                failures += 1
        for m in snapshot["memories"] if display else ():
            row = conn.execute("SELECT id,profile_id,photo_id FROM facts WHERE cloud_id=?", (m["id"],)).fetchone()
            if not row or not m.get("photoUrl"):
                continue
            if row["photo_id"]:
                with conn:
                    conn.execute("UPDATE facts SET photo_shared=1 WHERE id=? AND photo_shared=0", (row["id"],))
                continue
            photo_id = str(uuid.uuid4())
            try:
                data = await fetch_image(client, m["photoUrl"])
                jpeg, width, height = await run_in_threadpool(photos.sanitize, data)
                photos.write_photo(state.photos_dir, photo_id, jpeg)
                with conn:
                    conn.execute("INSERT INTO photos(id,profile_id,width,height) VALUES (?,?,?,?)",
                                 (photo_id, row["profile_id"], width, height))
                    conn.execute("UPDATE facts SET photo_id=?,photo_shared=1 WHERE id=?", (photo_id, row["id"]))
                changed += 1
            except (httpx.HTTPError, ValueError, OSError):
                failures += 1
    return changed, failures
