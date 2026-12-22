import {registerPlugin} from '@capacitor/core';

const SocialShare = registerPlugin('SocialShare');
const CHUNK = 256 * 1024;
const titles = {en:'Share', es:'Compartir', ca:'Comparteix', de:'Teilen', hu:'Megosztás'};

async function encoded(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (typeof bytes.toBase64 === 'function') return bytes.toBase64();
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

// Only the ordered, reviewed copies enter the bridge. Native code assigns neutral file names.
export async function deliverAndroid(files, action, lang, plugin = SocialShare) {
  const manifest = files.map(file => ({type:file.type.split(';')[0].toLowerCase(), size:file.size}));
  const {token} = await plugin.begin({files:manifest});
  try {
    for (const [index, file] of files.entries()) {
      for (let offset = 0; offset < file.size; offset += CHUNK) {
        const base64 = await encoded(file.slice(offset, offset + CHUNK));
        await plugin.append({token, index, offset, base64});
      }
    }
    const result = await plugin.deliver({token, action, title:titles[lang] || titles.en});
    return result.completed === true;
  } catch (error) {
    await plugin.abort({token}).catch(() => {});
    throw error;
  }
}
