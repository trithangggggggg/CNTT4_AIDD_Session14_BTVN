import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));

async function startTestServer(dbPath, port) {
  const proc = spawn(process.execPath, [path.join(rootDir, 'server.js')], {
    cwd: rootDir,
    env: { ...process.env, PORT: String(port), DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${baseUrl}/api/orders`);
      if (res.ok) return { proc, baseUrl };
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  proc.kill();
  throw new Error('Test server failed to start');
}

async function createOrder(baseUrl, payload) {
  const res = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return { status: res.status, body: await res.json() };
}

test('Bug #7: giảm 10% áp dụng từ đúng 5 kg cho tất cả dịch vụ', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laundry-bug7-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const { proc, baseUrl } = await startTestServer(dbPath, 4391);
  t.after(() => {
    proc.kill();
    setTimeout(() => fs.rmSync(tmpDir, { recursive: true, force: true }), 200);
  });

  const washDry5 = await createOrder(baseUrl, {
    customer: 'Chị Hạnh',
    phone: '0901000444',
    service: 'wash_dry',
    weight: 5,
  });
  assert.equal(washDry5.status, 201);
  assert.equal(washDry5.body.total, 90000);

  const wash5 = await createOrder(baseUrl, {
    customer: 'Anh Nam',
    phone: '0901000777',
    service: 'wash',
    weight: 5,
  });
  assert.equal(wash5.status, 201);
  assert.equal(wash5.body.total, 67500);

  const washIron5 = await createOrder(baseUrl, {
    customer: 'Chị Hoa',
    phone: '0901000888',
    service: 'wash_iron',
    weight: 5,
  });
  assert.equal(washIron5.status, 201);
  assert.equal(washIron5.body.total, 135000);

  const under5 = await createOrder(baseUrl, {
    customer: 'Chị Bích',
    phone: '0901000999',
    service: 'wash_dry',
    weight: 4.5,
  });
  assert.equal(under5.status, 201);
  assert.equal(under5.body.total, 90000);
});
