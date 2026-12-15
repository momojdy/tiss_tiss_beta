const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

const tools = {
  pencil: { width: 0.62, opacity: 0.76 },
  pen: { width: 0.92, opacity: 1 },
  brush: { width: 1.42, opacity: 0.9 },
  marker: { width: 1.72, opacity: 0.92 },
  highlighter: { width: 2.35, opacity: 0.38 },
};

function mixInk(from, to, progress) {
  const a = Number.parseInt(from.slice(1), 16);
  const b = Number.parseInt(to.slice(1), 16);
  return '#' + [16, 8, 0].map(shift => {
    const low = (a >>> shift) & 255;
    return Math.round(low + (((b >>> shift) & 255) - low) * clamp(progress, 0, 1)).toString(16).padStart(2, '0');
  }).join('').toUpperCase();
}

function shadeInk(stops, position) {
  const value = clamp(position, 0, 1);
  return value <= 0.5 ? mixInk(stops[0], stops[1], value * 2) : mixInk(stops[1], stops[2], (value - 0.5) * 2);
}

function cropHandle(bounds, point, tolerance) {
  const right = bounds.x + bounds.width;
  const bottom = bounds.y + bounds.height;
  if (point.x < bounds.x - tolerance || point.x > right + tolerance ||
      point.y < bounds.y - tolerance || point.y > bottom + tolerance) return undefined;

  const edge = (value, start, end, near, far) => {
    if (Math.min(Math.abs(value - start), Math.abs(value - end)) > tolerance) return '';
    return Math.abs(value - start) <= Math.abs(value - end) ? near : far;
  };
  return edge(point.y, bounds.y, bottom, 'n', 's') + edge(point.x, bounds.x, right, 'w', 'e') || 'move';
}

function moveCrop(bounds, handle, delta, width, height) {
  if (handle === 'move') return {
    ...bounds,
    x: clamp(Math.round(bounds.x + delta.x), 0, width - bounds.width),
    y: clamp(Math.round(bounds.y + delta.y), 0, height - bounds.height),
  };

  const minWidth = Math.min(32, bounds.width);
  const minHeight = Math.min(32, bounds.height);
  const right = bounds.x + bounds.width;
  const bottom = bounds.y + bounds.height;
  const left = handle.includes('w') ? clamp(Math.round(bounds.x + delta.x), 0, right - minWidth) : bounds.x;
  const top = handle.includes('n') ? clamp(Math.round(bounds.y + delta.y), 0, bottom - minHeight) : bounds.y;
  const nextRight = handle.includes('e') ? clamp(Math.round(right + delta.x), left + minWidth, width) : right;
  const nextBottom = handle.includes('s') ? clamp(Math.round(bottom + delta.y), top + minHeight, height) : bottom;
  return { x: left, y: top, width: nextRight - left, height: nextBottom - top };
}

function ratioCrop(bounds, ratio) {
  const width = Math.max(1, Math.round(Math.min(bounds.width, bounds.height * ratio)));
  const height = Math.max(1, Math.round(Math.min(bounds.height, bounds.width / ratio)));
  return { x: Math.round(bounds.x + (bounds.width - width) / 2),
    y: Math.round(bounds.y + (bounds.height - height) / 2), width, height };
}

function zoomWorkViewport(current, zoom, anchor, center, viewport) {
  const level = clamp(zoom, 1, 4);
  const ratio = level / current.zoom;
  return {
    zoom: level,
    x: clamp(center.x - (anchor.x - current.x) * ratio, viewport.width * (1 - level), 0),
    y: clamp(center.y - (anchor.y - current.y) * ratio, viewport.height * (1 - level), 0),
  };
}

function cropBounds(first, second, width, height) {
  const x = clamp(Math.round(Math.min(first.x, second.x)), 0, width - 1);
  const y = clamp(Math.round(Math.min(first.y, second.y)), 0, height - 1);
  const right = clamp(Math.round(Math.max(first.x, second.x)), x + 1, width);
  const bottom = clamp(Math.round(Math.max(first.y, second.y)), y + 1, height);
  return { x, y, width: right - x, height: bottom - y };
}

const inkColors = { dark: '#221926', white: '#FFFFFF', pink: '#B30081' };

function luminance(red, green, blue) {
  const linear = value => {
    const fraction = value / 255;
    return fraction <= 0.04045 ? fraction / 12.92 : ((fraction + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

function signatureColor(image, choice = 'auto') {
  if (choice !== 'auto') return inkColors[choice];
  const { data, width, height } = image;
  const left = Math.floor(width * 0.66);
  const top = Math.floor(height * 0.78);
  let white = 0;
  let dark = 0;
  const darkLuminance = luminance(34, 25, 38);
  for (let y = top; y < height; y += Math.max(1, Math.floor(height / 80))) {
    for (let x = left; x < width; x += Math.max(1, Math.floor(width / 80))) {
      const index = (y * width + x) * 4;
      const light = luminance(data[index], data[index + 1], data[index + 2]);
      white += Math.min(7, 1.05 / (light + 0.05));
      dark += Math.min(7, (Math.max(light, darkLuminance) + 0.05) / (Math.min(light, darkLuminance) + 0.05));
    }
  }
  return dark >= white ? inkColors.dark : inkColors.white;
}

function paintWork(source, bounds, strokes) {
  const { width, height } = bounds;
  const data = new Uint8Array(width * height * 4);
  if (source.data) {
    for (let y = 0; y < height; y++) {
      const start = ((bounds.y + y) * source.width + bounds.x) * 4;
      data.set(source.data.subarray(start, start + width * 4), y * width * 4);
    }
  } else data.fill(255);

  const mask = new Uint8Array(width * height);
  // An eraser removes ink from this editing session, leaving the underlying photo intact.
  const ink = strokes.some(stroke => stroke.erase) ? new Uint8Array(data.length) : undefined;
  const layer = ink ?? data;
  for (const stroke of strokes) {
    if (!stroke.points.length) continue;
    const color = Number.parseInt(stroke.color.slice(1), 16);
    const rgb = [color >>> 16, (color >>> 8) & 255, color & 255];
    const radius = stroke.width / 2;
    const opacity = clamp(stroke.opacity ?? 1, 0, 1);
    if (!opacity) continue;
    const nib = stroke.brush ?? 'pen';
    let left = width;
    let top = height;
    let right = 0;
    let bottom = 0;

    const dab = point => {
      const x = point.x - bounds.x;
      const y = point.y - bounds.y;
      const firstX = Math.max(0, Math.floor(x - radius - 1));
      const firstY = Math.max(0, Math.floor(y - radius - 1));
      const lastX = Math.min(width, Math.ceil(x + radius + 1));
      const lastY = Math.min(height, Math.ceil(y + radius + 1));
      if (firstX >= lastX || firstY >= lastY) return;
      left = Math.min(left, firstX);
      top = Math.min(top, firstY);
      right = Math.max(right, lastX);
      bottom = Math.max(bottom, lastY);
      for (let py = firstY; py < lastY; py++) {
        for (let px = firstX; px < lastX; px++) {
          const dx = px - x;
          const dy = py - y;
          const distance = nib === 'marker' ? Math.max(Math.abs(dx), Math.abs(dy) * 1.18) : Math.hypot(dx, dy);
          let coverage = clamp(radius + 0.5 - distance, 0, 1);
          if (nib === 'pencil') {
            // Anchor the grain to the image, so stroke spacing and zoom leave it unchanged.
            const grain = ((Math.imul(px + bounds.x, 371) ^ Math.imul(py + bounds.y, 733)) & 255) / 255;
            coverage *= 0.5 + 0.5 * grain;
          }
          if (nib === 'brush') coverage *= clamp(1 - (distance / Math.max(1, radius + 0.5)) ** 3, 0, 1);
          const index = py * width + px;
          mask[index] = Math.max(mask[index], Math.round(255 * coverage));
        }
      }
    };

    for (let index = 0; index < stroke.points.length; index++) {
      const point = stroke.points[index];
      const previous = stroke.points[index - 1];
      if (!previous) {
        dab(point);
      } else {
        const steps = Math.max(1, Math.ceil(Math.hypot(point.x - previous.x, point.y - previous.y) / Math.max(0.6, radius * 0.65)));
        for (let step = 1; step <= steps; step++) {
          const progress = step / steps;
          dab({ x: previous.x + (point.x - previous.x) * progress, y: previous.y + (point.y - previous.y) * progress });
        }
      }
    }

    // Composite each stroke once. Dabs that overlap must preserve the chosen ink opacity.
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const pixel = y * width + x;
        const coverage = mask[pixel] / 255 * opacity;
        if (!coverage) continue;
        const index = pixel * 4;
        if (stroke.erase) {
          layer[index + 3] = Math.round(layer[index + 3] * (1 - coverage));
        } else if (ink) {
          const previousAlpha = ink[index + 3] / 255 * (1 - coverage);
          const combinedAlpha = previousAlpha + coverage;
          for (let channel = 0; channel < 3; channel++) {
            ink[index + channel] = Math.round((ink[index + channel] * previousAlpha + rgb[channel] * coverage) / combinedAlpha);
          }
          ink[index + 3] = Math.round(combinedAlpha * 255);
        } else {
          for (let channel = 0; channel < 3; channel++) {
            data[index + channel] = Math.round(data[index + channel] * (1 - coverage) + rgb[channel] * coverage);
          }
        }
        mask[pixel] = 0;
      }
    }
  }

  if (ink) {
    for (let index = 0; index < data.length; index += 4) {
      const coverage = ink[index + 3] / 255;
      if (!coverage) continue;
      for (let channel = 0; channel < 3; channel++) {
        data[index + channel] = Math.round(data[index + channel] * (1 - coverage) + ink[index + channel] * coverage);
      }
    }
  }
  return { data, width, height };
}


const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let crc = byte;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
  return crc >>> 0;
});

function writePng({ data, width, height }) {
  const rowBytes = 1 + width * 3;
  const raw = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    // Each row begins with PNG filter 0, followed by RGB channels.
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const pixel = y * rowBytes + 1 + x * 3;
      raw[pixel] = data[offset];
      raw[pixel + 1] = data[offset + 1];
      raw[pixel + 2] = data[offset + 2];
    }
  }

  // Deflate stored blocks inside a zlib stream. Expo compresses this temporary
  // image with its native JPEG encoder before the Work is saved or uploaded.
  const blockLimit = 65535;
  const zlib = new Uint8Array(2 + raw.length + Math.ceil(raw.length / blockLimit) * 5 + 4);
  const zlibView = new DataView(zlib.buffer);
  zlib.set([0x78, 0x01]);
  let cursor = 2;
  let first = 1;
  let second = 0;
  for (let position = 0; position < raw.length; position += blockLimit) {
    const length = Math.min(blockLimit, raw.length - position);
    zlib[cursor] = position + length === raw.length ? 1 : 0;
    zlibView.setUint16(cursor + 1, length, true);
    zlibView.setUint16(cursor + 3, length ^ 0xFFFF, true);
    const block = raw.subarray(position, position + length);
    zlib.set(block, cursor + 5);
    cursor += length + 5;
    for (const byte of block) {
      first = (first + byte) % 65521;
      second = (second + first) % 65521;
    }
  }
  zlibView.setUint32(cursor, (second << 16) | first);

  const png = new Uint8Array(8 + 25 + 12 + zlib.length + 12);
  const view = new DataView(png.buffer);
  const header = new Uint8Array(13);
  const dimensions = new DataView(header.buffer);
  dimensions.setUint32(0, width);
  dimensions.setUint32(4, height);
  header[8] = 8;
  header[9] = 2;
  png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  cursor = 8;
  const chunk = (name, bytes) => {
    view.setUint32(cursor, bytes.length);
    for (let index = 0; index < 4; index++) png[cursor + 4 + index] = name.charCodeAt(index);
    png.set(bytes, cursor + 8);
    let crc = 0xFFFFFFFF;
    for (let offset = cursor + 4; offset < cursor + 8 + bytes.length; offset++) {
      crc = crcTable[(crc ^ png[offset]) & 0xFF] ^ (crc >>> 8);
    }
    view.setUint32(cursor + 8 + bytes.length, crc ^ 0xFFFFFFFF);
    cursor += 12 + bytes.length;
  };
  chunk('IHDR', header);
  chunk('IDAT', zlib);
  chunk('IEND', new Uint8Array(0));
  return png;
}

module.exports = { cropBounds, cropHandle, inkColors, moveCrop, paintWork, ratioCrop, shadeInk, signatureColor, tools, writePng, zoomWorkViewport };
