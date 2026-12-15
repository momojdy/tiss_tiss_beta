const assert = require('node:assert/strict');
const test = require('node:test');
const { inflateSync } = require('node:zlib');
const { cropBounds, cropHandle, moveCrop, paintWork, ratioCrop, shadeInk, signatureColor, writePng, zoomWorkViewport } = require('../src/shared/member/work-artwork');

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

test('crop corners resize, interior drags move, and ratio presets stay within the photo', () => {
  const bounds = { x: 20, y: 30, width: 100, height: 120 };
  assert.equal(cropHandle(bounds, { x: 118, y: 32 }, 16), 'ne');
  assert.equal(cropHandle(bounds, { x: 70, y: 95 }, 16), 'move');
  assert.deepEqual(moveCrop(bounds, 'nw', { x: 200, y: -30 }, 210, 190),
    { x: 88, y: 0, width: 32, height: 150 });
  assert.deepEqual(moveCrop(bounds, 'move', { x: 130, y: 400 }, 210, 190),
    { x: 110, y: 70, width: 100, height: 120 });
  assert.deepEqual(ratioCrop({ x: 0, y: 0, width: 160, height: 140 }, 4 / 5),
    { x: 24, y: 0, width: 112, height: 140 });
});

test('pinch zoom keeps its focal point and panning stays inside the canvas', () => {
  const viewport = { width: 300, height: 240 };
  const point = { x: 100, y: 80 };
  const zoom = zoomWorkViewport({ x: 0, y: 0, zoom: 1 }, 2, point, point, viewport);
  assert.deepEqual(zoom, { x: -100, y: -80, zoom: 2 });
  assert.deepEqual(zoomWorkViewport(zoom, 2, point, { x: -900, y: 300 }, viewport),
    { x: -300, y: 0, zoom: 2 });
  assert.deepEqual(zoomWorkViewport(zoom, 0.2, point, point, viewport), { x: 0, y: 0, zoom: 1 });
});

test('opacity is applied once per stroke and a new stroke can layer over it', () => {
  const bounds = { x: 0, y: 0, width: 100, height: 100 };
  const stroke = { color: '#000000', width: 9, opacity: 0.5, points: [{ x: 5, y: 10 }, { x: 28, y: 10 }, { x: 90, y: 10 }] };
  const index = (10 * 100 + 27) * 4;
  assert.equal(paintWork(bounds, bounds, [stroke]).data[index], 128);
  assert.equal(paintWork(bounds, bounds, [stroke, stroke]).data[index], 64);
  const transparent = { ...stroke, opacity: 0 };
  assert.equal(paintWork(bounds, bounds, [transparent, { ...stroke, points: [{ x: 40, y: 40 }] }]).data[index], 255);
});

test('a restricted color family preserves brand colors at its center and exposes both tints', () => {
  const magenta = ['#790050', '#BF008E', '#FFE2F2'];
  assert.equal(shadeInk(magenta, 0), '#790050');
  assert.equal(shadeInk(magenta, 0.5), '#BF008E');
  assert.equal(shadeInk(magenta, 0.75), '#DF71C0');
  assert.equal(shadeInk(magenta, 1), '#FFE2F2');
});

test('the eraser reveals only touched artwork and later strokes can cover that area', () => {
  const width = 80;
  const height = 42;
  const bounds = { x: 0, y: 0, width, height };
  const photo = { width, height, data: new Uint8Array(width * height * 4) };
  for (let i = 0; i < photo.data.length; i += 4) photo.data.set([180, 197, 222, 255], i);
  const red = { color: '#CC0044', width: 8, points: [{ x: 5, y: 20 }, { x: 75, y: 20 }] };
  const eraser = { color: '#000000', erase: true, width: 12, points: [{ x: 36, y: 15 }, { x: 36, y: 27 }] };
  const blue = { color: '#0033CC', width: 3, points: [{ x: 36, y: 20 }] };
  const pixel = (data, x, y) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];

  const erased = paintWork(photo, bounds, [red, eraser]);
  assert.deepEqual(pixel(erased.data, 36, 20), [180, 197, 222, 255]);
  assert.deepEqual(pixel(erased.data, 20, 20), [204, 0, 68, 255]);
  assert.deepEqual(pixel(erased.data, 65, 20), [204, 0, 68, 255]);
  assert.deepEqual(pixel(paintWork(photo, bounds, [red, eraser, blue]).data, 36, 20), [0, 51, 204, 255]);
  assert.deepEqual(pixel(paintWork(photo, bounds, [red, { ...eraser, width: 2 }]).data, 39, 20), [204, 0, 68, 255]);
  assert.deepEqual(pixel(photo.data, 20, 20), [180, 197, 222, 255]);
});
