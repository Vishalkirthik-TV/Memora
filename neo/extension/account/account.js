const element = id => document.getElementById(id);
const fromExtension = location.protocol === "chrome-extension:";
const engine = fromExtension ? "http://localhost:8080" : location.origin;
let busy = false;

function status(text, error = false) {
  element("status").classList.toggle("error", error);
  element("status").textContent = text;
}

async function request(body) {
  let response;
  try {
    response = await fetch(engine + "/api/cloud/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json", "X-Neo-Client": "companion",
      },
      body: JSON.stringify(body), signal: AbortSignal.timeout(100000),
    });
  } catch {
    throw new Error("Check that the NeoMemory engine is running on this computer and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.detail || "Unable to reach NeoMemory. Try again.");
  return data;
}

async function run(label, operation) {
  if (busy) return;
  busy = true;
  document.querySelectorAll("button").forEach(b => b.disabled = true);
  status(label);
  try { await operation(); }
  catch (error) { status(error.message, true); }
  finally {
    busy = false;
    document.querySelectorAll("button").forEach(b => b.disabled = false);
  }
}

element("login").onsubmit = event => {
  event.preventDefault();
  const password = element("password").value;
  element("password").value = "";
  return run("Checking patient account and syncing…", async () => {
    const result = await request({
      email: element("email").value.trim(), password,
      sharePhotos: element("photos").checked, enrollFaces: element("faces").checked,
    });
    const lines = [result.empty ? "Nothing to sync yet." : result.changed
      ? "Sync complete. " + result.changed + (result.changed === 1 ? " record updated." : " records updated.")
      : "Everything is up to date."];
    if (result.skippedPhotos) lines.push("Photos skipped · " + result.skippedPhotos + ". Check the photos or try syncing again.");
    if (result.skipped) lines.push("Missing phone numbers in People · " + result.skipped + " skipped.");
    if (result.pendingFaces) lines.push("Face enrollment pending · " + result.pendingFaces + ". Open People to enroll.");
    status(lines.join(" "));
  });
};
