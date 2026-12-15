const assert = require('node:assert/strict');
const test = require('node:test');
const { inflateSync } = require('node:zlib');
const { cropBounds, paintWork, signatureColor, writePng } = require('../src/shared/member/work-artwork');

test('cropping preserves the selected pixels and leaves the original unchanged', () => {
  const source = {
    width: 3, height: 2,
    data: Uint8Array.from([
      255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255,
      20, 20, 20, 255, 100, 100, 100, 255, 255, 255, 255, 255,
    ]),
  };
  const original = source.data.slice();
  const crop = cropBounds({ x: 5, y: 8 }, { x: 1, y: 0 }, source.width, source.height);
  assert.deepEqual(crop, { x: 1, y: 0, width: 2, height: 2 });
  assert.deepEqual([...paintWork(source, crop, []).data], [
    0, 255, 0, 255, 0, 0, 255, 255, 100, 100, 100, 255, 255, 255, 255, 255,
  ]);
  assert.deepEqual(source.data, original);
});

test('a blank canvas exports strokes and white space', () => {
  const bounds = { x: 0, y: 0, width: 64, height: 64 };
  const strokes = [{ color: '#B30081', width: 5, points: [{ x: 8, y: 12 }, { x: 48, y: 12 }] }];
  const picture = paintWork(bounds, bounds, strokes);
  const stroke = (12 * bounds.width + 28) * 4;
  assert.deepEqual([...picture.data.slice(stroke, stroke + 4)], [179, 0, 129, 255]);
  assert.deepEqual([...picture.data.slice(0, 4)], [255, 255, 255, 255]);
});

test('Auto follows the background near the signature and manual ink takes priority', () => {
  const bounds = { x: 0, y: 0, width: 48, height: 48 };
  const image = paintWork(bounds, bounds, []);
  assert.equal(signatureColor(image), '#221926');
  for (let y = 37; y < bounds.height; y++) {
    for (let x = 31; x < bounds.width; x++) {
      image.data.set([0, 0, 0, 255], (y * bounds.width + x) * 4);
    }
  }
  assert.equal(signatureColor(image), '#FFFFFF');
  assert.equal(signatureColor(image, 'dark'), '#221926');
  assert.equal(signatureColor(image, 'white'), '#FFFFFF');
  assert.equal(signatureColor(image, 'pink'), '#B30081');
});

test('the temporary PNG uses standard dimensions, RGB pixels and zlib blocks', () => {
  const canvas = { x: 0, y: 0, width: 180, height: 180 };
  const png = Buffer.from(writePng(paintWork(canvas, canvas, [
    { color: '#221926', width: 6, points: [{ x: 12, y: 12 }, { x: 112, y: 12 }] },
  ])));
  assert.equal(png.readUInt32BE(16), 180);
  assert.equal(png.readUInt32BE(20), 180);
  assert.equal(png.toString('ascii', 37, 41), 'IDAT');
  const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
  assert.equal(raw.length, 180 * (1 + 180 * 3));
  assert.deepEqual([...raw.subarray(0, 4)], [0, 255, 255, 255]);
  const painted = 12 * (1 + 180 * 3) + 1 + 40 * 3;
  assert.deepEqual([...raw.subarray(painted, painted + 3)], [34, 25, 38]);
});
