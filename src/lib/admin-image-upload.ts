'use client';

import {getSupabaseBrowserClient} from './supabase/browser';

function toWebp(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error('Image conversion failed.')), 'image/webp', quality
  ));
}

export async function uploadMachineImage(file: File, slug: string, index: number) {
  return uploadContentImage(file, 'machines', slug, index);
}

export async function uploadContentImage(file: File, folder: 'machines' | 'articles' | 'industries' | 'projects', slug: string, index: number) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Enter a valid slug first.');
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const bitmap = await createImageBitmap(file, {imageOrientation: 'from-image'});
  try {
    let width = Math.min(1600, bitmap.width);
    let height = Math.max(1, Math.round(bitmap.height * width / bitmap.width));
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing is unavailable.');
    let blob: Blob | null = null;
    while (width >= 1) {
      canvas.width = width;
      canvas.height = height;
      context.drawImage(bitmap, 0, 0, width, height);
      for (const quality of [0.8, 0.7, 0.6, 0.5, 0.4]) {
        const candidate = await toWebp(canvas, quality);
        if (candidate.type !== 'image/webp') throw new Error('WebP conversion is unavailable.');
        if (candidate.size < 900_000) { blob = candidate; break; }
      }
      if (blob) break;
      if (width === 1) break;
      width = Math.max(1, Math.floor(width * 0.8));
      height = Math.max(1, Math.round(bitmap.height * width / bitmap.width));
    }
    if (!blob) throw new Error('The image could not be reduced below 900 KB.');
  const objectPath = `${folder}/${slug}/${crypto.randomUUID()}-${index}.webp`;
    const bucket = supabase.storage.from('media');
    const {error} = await bucket.upload(objectPath, blob, {contentType: 'image/webp', upsert: false});
    if (error) throw new Error('Image upload failed. Check your session and try again.');
    return {url: bucket.getPublicUrl(objectPath).data.publicUrl, width, height};
  } finally {
    bitmap.close();
  }
}
