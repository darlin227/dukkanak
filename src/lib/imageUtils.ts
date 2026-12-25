/** Shrinks a photo before it is stored/uploaded (keeps cloud storage usage small). Browser only. */
export const MAX_IMAGE_SIDE = 640;
export const IMAGE_QUALITY = 0.72;

export async function compressImage(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; // JPEG has no transparency
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', IMAGE_QUALITY));
  if (!blob) throw new Error('image compression failed');
  return blob;
}

export const newImagePath = (userId: string, productId: string) => `${userId}/${productId}-${Date.now()}.jpg`;
