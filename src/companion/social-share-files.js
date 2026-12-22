import { Capacitor } from '@capacitor/core';
import { deliverAndroid } from './social-share-android.js';

export function jpeg(canvas) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image encoding failed'))), 'image/jpeg', 0.94),
  );
}

export function release(item) {
  if (item.kind === 'video') item.node.pause();
  item.node.removeAttribute('src');
  if (item.kind === 'video') item.node.load();
  URL.revokeObjectURL(item.url);
}

// Decode one image at a time. Re-encoding drops source EXIF, including GPS coordinates.
async function imageCopy(file) {
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
    const scale = Math.min(1, 2560 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await jpeg(canvas);
  } finally {
    URL.revokeObjectURL(img.src);
  }
}

export async function importItem(file, t) {
  const video = file.type.startsWith('video/') || (!file.type && /\.(mov|mp4|webm|m4v|3gp|mkv)$/i.test(file.name));
  const types = { mov: 'quicktime', webm: 'webm', mkv: 'x-matroska', '3gp': '3gpp' };
  const type =
    file.type && file.type !== 'video/x-m4v'
      ? file.type
      : 'video/' + (types[file.name.split('.').pop().toLowerCase()] || 'mp4');
  const blob = video ? file.slice(0, file.size, type) : await imageCopy(file);
  const node = video ? document.createElement('video') : new Image();
  const item = { kind: video ? 'video' : 'image', url: URL.createObjectURL(blob), node, blob, crops: {} };
  try {
    if (video) {
      node.controls = node.playsInline = true;
      node.preload = 'auto';
      node.setAttribute('aria-label', t.video);
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Video timed out')), 20000);
        node.onloadeddata = () => {
          clearTimeout(timeout);
          resolve();
        };
        node.onerror = () => {
          clearTimeout(timeout);
          reject(new Error('Unsupported video'));
        };
        node.src = item.url;
        node.load();
      });
    } else {
      node.alt = t.post;
      node.src = item.url;
      await node.decode();
    }
    return item;
  } catch (error) {
    release(item);
    throw error;
  }
}

// The first file always comes from the preview canvas. Never include a second copy of the cover.
export function orderedFiles(cover, sequence) {
  const ext = {
    'image/jpeg': 'jpg',
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
    'video/3gpp': '3gp',
    'video/x-matroska': 'mkv',
  };
  return [cover, ...sequence.slice(1).map((item) => item.blob)].map((blob, index) => {
    const type = blob.type.split(';')[0];
    if (!ext[type]) throw new Error('Unsupported file');
    return new File([blob], String(index + 1).padStart(2, '0') + '-SPino.' + ext[type], { type });
  });
}

export const android = Capacitor.getPlatform() === 'android';

export async function deliver(files, action, language) {
  if (android) return deliverAndroid(files, action, language);
  if (action === 'share') {
    if (!navigator.share || !navigator.canShare?.({ files })) return null;
    await navigator.share({ files });
  } else {
    let output = files[0];
    if (files.length > 1) {
      const { zipSync } = await import('fflate');
      const entries = {};
      for (const file of files) entries[file.name] = new Uint8Array(await file.arrayBuffer());
      output = new File([zipSync(entries, { level: 0 })], 'SPino.zip', { type: 'application/zip' });
    }
    const link = document.createElement('a');
    link.download = output.name;
    link.href = URL.createObjectURL(output);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  return true;
}
