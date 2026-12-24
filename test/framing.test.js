import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameRect, insideCircle } from '../public/shared/framing.js';

const corners = (w, h) => Math.hypot(w, h);

test('framing: widescreen 1920x1080', () => {
  const fill = frameRect(1920, 1080, 'fill');
  assert.deepEqual([fill.w, fill.h, fill.sw, fill.sh, fill.sx, fill.cropped], [720, 720, 1080, 1080, 420, 'x']);
  const bal = frameRect(1920, 1080, 'balanced');
  assert.deepEqual([bal.w, bal.h, bal.sw, bal.sh, bal.sx], [576, 432, 1440, 1080, 240]);
  const whole = frameRect(1920, 1080, 'whole');
  assert.deepEqual([whole.w, whole.h, whole.sw, whole.sh, whole.cropped], [624, 352, 1920, 1080, null]);
  for (const r of [bal, whole]) assert.ok(corners(r.w, r.h) <= 720, 'corners inside the circle');
});

test('framing: crop position moves the cut', () => {
  assert.equal(frameRect(1920, 1080, 'fill', 'start').sx, 0);
  assert.equal(frameRect(1920, 1080, 'fill', 'end').sx, 840);
  assert.equal(frameRect(1920, 1080, 'balanced', 'end').sx, 480);
});

test('framing: tall phone video 1080x1920', () => {
  const fill = frameRect(1080, 1920, 'fill', 'start');
  assert.deepEqual([fill.w, fill.h, fill.sy, fill.sh, fill.cropped], [720, 720, 0, 1080, 'y']);
  const bal = frameRect(1080, 1920, 'balanced');
  assert.deepEqual([bal.w, bal.h, bal.sw, bal.sh], [432, 576, 1080, 1440]);
  const whole = frameRect(1080, 1920, 'whole');
  assert.ok(whole.h > whole.w && corners(whole.w, whole.h) <= 720);
});

test('framing: 4:3 and square sources are not cropped by Balanced', () => {
  assert.equal(frameRect(640, 480, 'balanced').cropped, null);
  assert.equal(frameRect(500, 500, 'balanced').cropped, null);
  const sq = insideCircle(1);
  assert.equal(sq.w, sq.h);
  assert.ok(corners(sq.w, sq.h) <= 720);
});
