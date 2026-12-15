import { FlipType, ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';
import { decode } from 'jpeg-js';
import { Image, Platform } from 'react-native';
import { inkColors, signatureColor, writePng, type SignatureChoice, type WorkPixels } from '../../../shared/member/work-artwork';

export type WorkImage = { uri: string; bytes: ArrayBuffer; automaticInk: string };

export function newProfileWorkId() {
  return globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, character => {
    const value = Math.floor(Math.random() * 16);
    return (character === 'x' ? value : (value & 3) | 8).toString(16);
  });
}

async function readImage(uri: string) {
  if (Platform.OS !== 'web' && uri.startsWith('file:')) return new File(uri).arrayBuffer();
  const response = await fetch(uri);
  if (!response.ok) throw new Error('Could not open the photo.');
  return response.arrayBuffer();
}

export async function loadWorkImage(uri: string, operation?: 'rotate' | 'flip') {
  let copy: File | undefined;
  let normalized = uri;
  if (Platform.OS !== 'web' && /^https?:/.test(uri)) {
    const bytes = await readImage(uri);
    copy = new File(Paths.cache, 'work-input-' + newProfileWorkId());
    copy.create();
    copy.write(new Uint8Array(bytes));
    normalized = copy.uri;
  }
  try {
    const { width, height } = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      Image.getSize(normalized, (w, h) => resolve({ width: w, height: h }), reject);
    });
    const scale = Math.min(1, 1440 / Math.max(width, height));
    const context = ImageManipulator.manipulate(normalized);
    if (scale < 1) context.resize({ width: Math.max(1, Math.round(width * scale)) });
    if (operation === 'rotate') context.rotate(90);
    if (operation === 'flip') context.flip(FlipType.Horizontal);
    try {
      const rendered = await context.renderAsync();
      try {
        const photo = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.94 });
        const pixels = decode(new Uint8Array(await readImage(photo.uri)), { useTArray: true, maxResolutionInMP: 4 });
        return { pixels, uri: photo.uri };
      } finally {
        rendered.release();
      }
    } finally {
      context.release();
    }
  } finally {
    if (copy?.exists) copy.delete();
  }
}

export async function exportWorkImage(pixels: WorkPixels): Promise<WorkImage> {
  const data = writePng(pixels);
  const automaticInk = signatureColor(pixels);
  let scratch: File | undefined;
  let uri: string;
  if (Platform.OS === 'web') {
    uri = URL.createObjectURL(new Blob([data], { type: 'image/png' }));
  } else {
    scratch = new File(Paths.cache, 'work-pixels-' + newProfileWorkId() + '.png');
    scratch.create();
    scratch.write(data);
    uri = scratch.uri;
  }

  try {
    const context = ImageManipulator.manipulate(uri);
    try {
      const image = await context.renderAsync();
      try {
        const photo = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.88 });
        return { uri: photo.uri, bytes: await readImage(photo.uri), automaticInk };
      } finally {
        image.release();
      }
    } finally {
      context.release();
    }
  } finally {
    if (scratch?.exists) scratch.delete();
    else if (Platform.OS === 'web') URL.revokeObjectURL(uri);
  }
}

export function workSignatureInk(choice: SignatureChoice, automaticInk: string | undefined, fallback: string) {
  if (choice === 'auto') return automaticInk ?? fallback;
  return inkColors[choice];
}
