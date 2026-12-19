// Run with npm run test:sync. Uses the configured PostgreSQL connection, but all
// fixtures and DDL live in transaction-local temporary tables and are rolled back.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import sharp from 'sharp';
import { deletePhoto } from '../src/storage/objectStorage.js';
import { pool } from '../src/db.js';
import circles from '../src/routes/circle.js';
import { CircleError } from '../src/circles.js';
import auth from '../src/routes/auth.js';
import mobile, { extensionRouter } from '../src/routes/mobileSync.js';
import people from '../src/routes/people.js';
import memories from '../src/routes/memories.js';

test('patient login, cross-device links, retry safety and owner isolation', async () => {
  const client = await pool.connect();
  const app = express();
  app.use(express.json());
  app.use('/api/circle', circles);
  app.use('/api/auth', auth);
  app.use('/api/extension', extensionRouter);
  app.use('/api/mobile', mobile);
  app.use('/api/people', people);
  app.use('/api/memories', memories);
  app.use((err: any, req: any, res: any, next: any) => {
    if (err instanceof CircleError) return res.status(err.status).json({ error: err.message });
    next(err);
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const origin = 'http://127.0.0.1:' + address.port;
    await client.query('BEGIN');
    await client.query('SET LOCAL search_path TO pg_temp');
    for (const migration of ['001_initial','002_mobile_sync','003_photo_storage','004_people_sync','005_patient_sync','006_circles']) {
      const sql = await readFile(new URL('../migrations/' + migration + '.sql', import.meta.url), 'utf8');
      await client.query(sql.replaceAll('CREATE TABLE', 'CREATE TEMP TABLE'));
    }
    const query = (sql: string, args?: unknown[]) => client.query(
      ({ BEGIN: 'SAVEPOINT nested', COMMIT: 'RELEASE SAVEPOINT nested', ROLLBACK: 'ROLLBACK TO SAVEPOINT nested' } as Record<string,string>)[sql] ?? sql, args);
    Object.assign(pool, { query, connect: async () => ({ query, release() {} }) });

    async function post(path: string, data: unknown, token?: string, status = 200) {
      const res = await fetch(origin + '/api/' + path, {
        method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
        body: JSON.stringify(data),
      });
      assert.equal(res.status, status, path + ' returned ' + res.status);
      return res.json() as Promise<any>;
    }
    const credentials = { email: 'patient@example.org', password: randomUUID() };
    const registration = { ...credentials, displayName: 'Test', cloudConsent: true };
    const patient = await post('auth/mobile/register', { ...registration, role: 'patient' }, undefined, 201);
    const other = { email: 'care@example.org', password: randomUUID() };
    const caregiver = await post('auth/mobile/register', { ...registration, ...other, role: 'caregiver' }, undefined, 201);
    assert.equal(patient.user.setup, 'started');
    assert.equal(patient.user.role, null);
    const ownerProfile = { name: 'Test patient', birthday: '1954-01-02', role: 'patient', relation: 'Self' };
    const helperProfile = { name: 'Test helper', birthday: '1990-10-10', role: 'caregiver',
      relation: 'Daughter', phone: '+12025550192', careType: 'Friend' };
    await post('circle/confirm', { profile: ownerProfile }, patient.token, 400);
    await post('mobile/sync', {}, patient.token, 403);
    await post('auth/extension/login', credentials, undefined, 403);
    const portrait = (body: Buffer) => fetch(origin + '/api/circle/portrait', {
      method: 'POST', headers: { 'content-type': 'image/png', authorization: 'Bearer ' + patient.token },
      body: new Uint8Array(body),
    });
    assert.equal((await portrait(Buffer.from('invalid photo'))).status, 400);
    if (process.env.TEST_CIRCLE_PHOTO === '1') {
      const png = await sharp({ create: { width: 200, height: 200, channels: 3, background: '#bfdacf' } }).png().toBuffer();
      try {
        const uploaded = await portrait(png);
        assert.equal(uploaded.status, 200);
        const { photoUrl } = await uploaded.json() as { photoUrl: string };
        const image = await fetch(photoUrl);
        assert.equal(image.status, 200);
        assert.equal((await sharp(Buffer.from(await image.arrayBuffer())).metadata()).format, 'jpeg');
      } finally {
        const key = (await client.query('SELECT portrait_key FROM users WHERE id=$1', [patient.user.id])).rows[0].portrait_key;
        if (key?.startsWith('users/' + patient.user.id + '/portrait/')) await deletePhoto(key);
      }
    }
    // Simulate stored keys without touching a real person's image.
    await client.query("UPDATE users SET portrait_key='test/portrait.jpg'");
    const owner = await post('circle/confirm', { profile: ownerProfile }, patient.token);
    assert.ok(owner.invitation.code && owner.invitation.link);
    const token = owner.invitation.link.split('#invite=')[1];
    const preview = await post('circle/preview', { token }, caregiver.token);
    assert.equal(preview.name, ownerProfile.name);
    const directory = async () => {
      const reply = await fetch(origin + '/api/people', { headers: {
        authorization: 'Bearer ' + caregiver.token, 'x-care-circle': patient.user.id,
      } });
      return { status: reply.status, data: await reply.json() as any };
    };
    const existing = await post('people', { name: 'Original', phone: helperProfile.phone, relationship: 'Relative' }, patient.token, 201);
    const pending = await post('circle/confirm', { profile: helperProfile, destination: { email: credentials.email } }, caregiver.token);
    assert.equal(pending.members[0].status, 'pending');
    assert.equal((await directory()).status, 403);
    const approved = await post('circle/members', { id: caregiver.user.id, approve: true }, patient.token);
    assert.equal(approved.members[0].status, 'active');
    assert.equal((await directory()).data.people[0].id, existing.person.id);
    assert.equal((await directory()).data.people[0].isMember, true);
    const snapshot = await post('mobile/sync', { deleted: [{ kind: 'Person', remoteId: existing.person.id }] }, patient.token);
    assert.equal(snapshot.people[0].isMember, true);
    await post('circle/confirm', { profile: { ...helperProfile, name: 'Edited name' } }, caregiver.token);
    assert.equal((await directory()).data.people[0].name, 'Edited name');
    await post('circle/members', { id: caregiver.user.id, approve: false }, patient.token);
    assert.equal((await directory()).status, 403);
    await post('circle/invite', { action: 'pause' }, patient.token);
    await post('circle/join', { token }, caregiver.token, 410);
    await post('circle/invite', { action: 'resume' }, patient.token);
    await post('circle/join', { token }, caregiver.token);
    const again = await post('circle/join', { code: owner.invitation.code }, caregiver.token);
    assert.equal(again.members.length, 1);
    assert.equal((await directory()).data.people.length, 1);
    await post('circle/invite', { action: 'regenerate' }, patient.token);
    await post('circle/join', { token }, caregiver.token, 410);
    const patientGrant = await post('auth/extension/login', credentials);
    const companion = await post('extension/sync', {}, patientGrant.token);
    assert.ok(companion.patient.photoUrl && companion.people[0].photoUrl);
    assert.equal(companion.patient.id, patient.user.id);
    await client.query('DELETE FROM people');
    // Legacy fixtures exercise the original personal-directory paths.
    await client.query("UPDATE users SET setup='legacy', role=CASE WHEN id=$1 THEN 'patient' ELSE 'caregiver' END", [patient.user.id]);
    const grant = async () => (await post('auth/extension/login', credentials)).token;
    await post('auth/extension/login', other, undefined, 403);
    await post('extension/sync', {}, caregiver.token, 401);
    await post('extension/sync', {}, patient.token, 401);
    const oneUse = await grant();
    await post('mobile/sync', {}, oneUse, 401);
    const empty = await post('extension/sync', {}, oneUse);
    assert.deepEqual(empty, { people: [], memories: [], personLinks: {} });
    await post('extension/sync', {}, oneUse, 401);
    const profile = { phone: '+1 (202) 555-0100', name: 'Test Person', relationship: 'Friend' };
    const web = await post('people', profile, patient.token, 201);
    await post('people', profile, caregiver.token, 201);
    assert.equal(web.person.phone, '+12025550100');
    const memory = { title: 'Dog', detail: 'Bruno is a dog', triggerPhrase: 'bruno, dog', createdAt: Date.now() };
    const upload = {
      people: [{ ...profile, phone: '0012025550100', clientId: 'neo-person', createdAt: Date.now(), birthday: '08-16', conversationStarters: ['How is Bruno?'] }],
      memories: [{ ...memory, clientId: 'neo-fact', personRef: 'neo-person' }],
    };
    for (let round = 0; round < 2; round++) {
      const data = await post('extension/sync', upload, await grant());
      assert.equal(data.people.length, 1);
      assert.equal(data.people[0].birthday, '08-16');
      assert.equal(data.memories.length, 1);
      assert.equal(data.memories[0].personId, web.person.id);
    }
    const phone = await post('mobile/sync', {
      people: [{ ...profile, clientId: 'mobile-person', createdAt: Date.now() }],
      memories: [{ ...memory, personRef: 'mobile-person', clientId: 'mobile-memory' }],
    }, patient.token);
    assert.equal(phone.personLinks['mobile-person'], web.person.id);
    assert.equal(phone.memories.length, 2);
    await client.query("UPDATE memories SET status='pending' WHERE mobile_client_id='neo-fact'");
    const changed = await post('extension/sync', { profileChanges: [{ id: web.person.id, previousPhone: profile.phone,
      previousBirthday: '08-16', birthday: '08-17', phone: '+12025550111' }] }, await grant());
    assert.equal(changed.people[0].phone, '+12025550111');
    assert.equal(changed.memories.length, 1);
    assert.equal(changed.memories[0].clientId, 'mobile-memory');
    await post('mobile/sync', { memories: [{...memory, personRef: 'cloud-person:' + web.person.id,
      clientId: 'wrong-owner'}] }, caregiver.token, 409);
    assert.equal((await post('mobile/sync', {}, caregiver.token)).memories.length, 0);
    const last = await post('extension/sync', {}, await grant());
    assert.equal(last.people[0].birthday, '08-17');
    assert.equal(last.memories[0].triggerPhrase, 'bruno, dog');
    if (process.env.TEST_NEO_PYTHON) {
      const child = spawn(process.env.TEST_NEO_PYTHON, ['-c', `
import json, sys
from fastapi.testclient import TestClient
from app.main import create_app
auth = json.load(sys.stdin)
with TestClient(create_app(':memory:')) as api:
    def sync():
        reply = api.post('/api/cloud/sync', json=auth, headers={'X-Neo-Client': 'companion'})
        assert reply.status_code == 200, reply.text
        return reply.json()
    assert sync()['changed'] == 2
    person, = api.get('/api/profiles').json()
    assert person['phone'] == '+12025550111'
    assert person['facts'][0]['trigger_keywords'] == ['bruno', 'dog']
    result = api.post('/api/profiles/' + person['id'] + '/facts',
                      json={'display_text':'New desktop fact', 'trigger_keywords':['desktop']})
    assert result.status_code == 201
    assert sync()['changed'] == 1
    assert sync()['changed'] == 0
`], {
        cwd: fileURLToPath(new URL('../../neo/backend/', import.meta.url)),
        env: { ...process.env, NEOMEMORY_API_URL: origin }, stdio: ['pipe', 'inherit', 'inherit'],
      });
      child.stdin.end(JSON.stringify(credentials));
      assert.equal((await once(child, 'exit'))[0], 0);
      const returned = await post('mobile/sync', {}, patient.token);
      assert.equal(returned.memories.length, 2);
      assert.equal(returned.memories.find((m: { detail: string }) => m.detail === 'New desktop fact').personId, web.person.id);
    }
  } finally {
    server.close();
    await client.query('ROLLBACK');
    client.release();
    await pool.end();
  }
});
