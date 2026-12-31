import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateOrderTotal } from '../src/pricing.js';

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

test('Giặt gấp: tính thêm 30% sau giảm giá, hẹn trả trong ngày, trả trường express', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laundry-express-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const { proc, baseUrl } = await startTestServer(dbPath, 4392);
  t.after(() => {
    proc.kill();
    setTimeout(() => fs.rmSync(tmpDir, { recursive: true, force: true }), 200);
  });

  // 3 kg giặt sấy gấp = 78.000
  const express3 = await createOrder(baseUrl, {
    customer: 'Anh Minh',
    phone: '0902000111',
    service: 'wash_dry',
    weight: 3,
    express: true,
  });
  assert.equal(express3.status, 201);
  assert.equal(express3.body.total, 78000);
  assert.equal(express3.body.express, true);
  assert.equal(express3.body.pickupDate, express3.body.receivedDate);
  assert.equal(express3.body.total, calculateOrderTotal('wash_dry', 3, true));

  // 5 kg giặt sấy gấp = 117.000 (giảm 10% còn 90.000, cộng 30% = 117.000)
  const express5 = await createOrder(baseUrl, {
    customer: 'Chị Thảo',
    phone: '0902000222',
    service: 'wash_dry',
    weight: 5,
    express: true,
  });
  assert.equal(express5.status, 201);
  assert.equal(express5.body.total, 117000);
  assert.equal(express5.body.express, true);
  assert.equal(express5.body.pickupDate, express5.body.receivedDate);
  assert.equal(express5.body.total, calculateOrderTotal('wash_dry', 5, true));

  // Bỏ trống express -> mặc định false, hẹn trả sau 2 ngày
  const normal = await createOrder(baseUrl, {
    customer: 'Bác Hùng',
    phone: '0902000333',
    service: 'wash',
    weight: 2,
  });
  assert.equal(normal.status, 201);
  assert.equal(normal.body.express, false);
  assert.notEqual(normal.body.pickupDate, normal.body.receivedDate);
});

test('Migration dữ liệu cũ: giữ nguyên giá và express = false cho phiếu trước đó', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laundry-migrate-'));
  const dbPath = path.join(tmpDir, 'legacy.db');

  // Dựng DB theo schema cũ (chưa có cột express)
  const legacyDb = new DatabaseSync(dbPath);
  legacyDb.exec(`CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer TEXT, phone TEXT, service TEXT, weight REAL, total INTEGER,
    status TEXT, received_date TEXT, pickup_date TEXT, delivered_date TEXT
  )`);
  legacyDb.prepare(
    'INSERT INTO orders (customer,phone,service,weight,total,status,received_date,pickup_date,delivered_date) VALUES (?,?,?,?,?,?,?,?,?)'
  ).run('Chị Hạnh', '0901000444', 'wash_dry', 5, 100000, 'received', '2026-12-30', '2027-01-01', null);
  legacyDb.close();

  const { proc, baseUrl } = await startTestServer(dbPath, 4393);
  t.after(() => {
    proc.kill();
    setTimeout(() => fs.rmSync(tmpDir, { recursive: true, force: true }), 200);
  });

  const listRes = await fetch(`${baseUrl}/api/orders`);
  assert.equal(listRes.status, 200);
  const orders = await listRes.json();
  assert.equal(orders.length, 1);
  assert.equal(orders[0].customer, 'Chị Hạnh');
  assert.equal(orders[0].total, 100000);
  assert.equal(orders[0].express, false);

  // Tạo thêm phiếu gấp mới trên DB đã migrate
  const created = await createOrder(baseUrl, {
    customer: 'Anh Khoa',
    phone: '0903000111',
    service: 'wash_dry',
    weight: 5,
    express: true,
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.total, 117000);
  assert.equal(created.body.express, true);
});
