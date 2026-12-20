import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ART_FILES, ART_META, artLocalBounds } from '../src/games/constellation/constellationArtData.js';
import { CONSTELLATIONS } from '../src/games/meteor/meteorData.js';

const ART_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/games/constellation/art');

test('هر ۱۳ صورت فلکی بازی تصویر و فرادادهٔ جای‌گذاری دارند', () => {
  const gameIds = Object.keys(CONSTELLATIONS).sort();
  assert.deepEqual(Object.keys(ART_FILES).sort(), gameIds);
  assert.deepEqual(Object.keys(ART_META).sort(), gameIds);
});

test('ابعاد فراداده با فایل‌های PNG واقعی می‌خواند و تصویرها کادر ستارگان را پوشش می‌دهند', () => {
  for (const [id, file] of Object.entries(ART_FILES)) {
    const buf = fs.readFileSync(path.join(ART_DIR, file));
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${file} باید PNG باشد`);
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    const meta = ART_META[id];
    assert.equal(meta.W, w, `عرض ${id}`);
    assert.equal(meta.H, h, `ارتفاع ${id}`);
    const scale = Math.hypot(meta.A[0], meta.A[1]);
    assert.ok(scale > 0.1 && scale < 0.8, `مقیاس جای‌گذاری ${id} معتبر است`);
    const b = artLocalBounds(meta);
    assert.ok(b.maxX - b.minX > 40 && b.maxY - b.minY > 40, `اندازهٔ تصویر ${id}`);
    assert.ok(b.minX < 50 && b.maxX > 50 && b.minY < 50 && b.maxY > 50, `تصویر ${id} مرکز ستارگان را در بر می‌گیرد`);
  }
});
