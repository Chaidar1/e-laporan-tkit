/**
 * Kompresi gambar otomatis di sisi browser (anti-error 413 di HP & hemat cache offline).
 * - Mendukung orientasi otomatis kamera HP lewat createImageBitmap (fallback ke Image).
 * - Resize proporsional (tidak pernah memperbesar gambar kecil).
 * - Penyesuaian kualitas adaptif agar ukuran data URL selalu di bawah target.
 */

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

function isLikelyImageFile(file) {
  if (!file) return false;
  if (typeof file.type === 'string' && file.type.startsWith('image/')) return true;
  if (typeof file.name === 'string' && IMAGE_EXT_RE.test(file.name)) return true;
  return false;
}

async function decodeImageSource(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close?.(),
      };
    } catch {
      // fallback ke HTMLImageElement
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Format foto tidak didukung oleh browser ini.'));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function renderToJpegDataUrl(source, targetW, targetH, quality) {
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung kanvas kompresi gambar.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressImageFile(
  file,
  {
    maxDimension = 1080,
    maxDataUrlChars = 420_000, // ~300 KB biner, sangat aman di bawah limit 4,5 MB Vercel
    initialQuality = 0.78,
    minQuality = 0.42,
    maxInputMB = 25,
  } = {}
) {
  if (!isLikelyImageFile(file)) {
    throw new Error('File yang dipilih bukan gambar. Pilih foto berformat JPG, PNG, atau WebP.');
  }
  if (file.size > maxInputMB * 1024 * 1024) {
    throw new Error(`Ukuran foto terlalu besar (maksimal ${maxInputMB} MB).`);
  }

  const decoded = await decodeImageSource(file);
  try {
    const { source, width, height } = decoded;
    if (!width || !height) {
      throw new Error('Dimensi foto tidak terbaca.');
    }

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    let targetW = Math.max(1, Math.round(width * scale));
    let targetH = Math.max(1, Math.round(height * scale));
    let quality = initialQuality;

    let dataUrl = renderToJpegDataUrl(source, targetW, targetH, quality);

    // Turunkan kualitas secara bertahap bila hasil masih melebihi batas target
    while (dataUrl.length > maxDataUrlChars && quality > minQuality) {
      quality = Math.max(minQuality, Number((quality - 0.12).toFixed(2)));
      dataUrl = renderToJpegDataUrl(source, targetW, targetH, quality);
    }

    // Jika masih melebihi batas (foto sangat detail/ramai), perkecil dimensi 20% maksimal 2 kali
    let shrinkTries = 0;
    while (dataUrl.length > maxDataUrlChars && shrinkTries < 2 && Math.max(targetW, targetH) > 360) {
      targetW = Math.max(1, Math.round(targetW * 0.8));
      targetH = Math.max(1, Math.round(targetH * 0.8));
      dataUrl = renderToJpegDataUrl(source, targetW, targetH, quality);
      shrinkTries += 1;
    }

    const originalKB = Math.max(1, Math.round(file.size / 1024));
    const compressedKB = Math.max(1, Math.round((dataUrl.length * 0.75) / 1024));

    return {
      dataUrl,
      width: targetW,
      height: targetH,
      originalKB,
      compressedKB,
    };
  } finally {
    decoded.cleanup?.();
  }
}

export const AVATAR_COMPRESS_OPTS = {
  maxDimension: 420,
  maxDataUrlChars: 160_000, // ~120 KB
  initialQuality: 0.78,
};

export const HABIT_PHOTO_COMPRESS_OPTS = {
  maxDimension: 1080,
  maxDataUrlChars: 400_000, // ~295 KB
  initialQuality: 0.78,
};

export const SEMESTER_DOC_PHOTO_OPTS = {
  maxDimension: 900,
  maxDataUrlChars: 240_000, // ~175 KB per foto (4 foto tetap < 800 KB untuk PDF & Drive)
  initialQuality: 0.75,
};
