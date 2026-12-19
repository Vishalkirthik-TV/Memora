// Keep uploads below the Vercel Functions request limit, including on phones
// that produce large photos. The server independently validates every image.
const maxBytes = 4 * 1024 * 1024;

export async function preparePortrait(file: File): Promise<Blob> {
  if (file.size <= maxBytes) return file;
  if (file.size > 8 * 1024 * 1024) throw new Error('Choose a photo up to 8 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Please choose a smaller photo.');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (blob && blob.size <= maxBytes) resolve(blob);
      else reject(new Error('Please choose a smaller photo.'));
    }, 'image/jpeg', 0.9));
  } finally {
    bitmap.close();
  }
}
