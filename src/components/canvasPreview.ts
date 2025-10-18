
'use client';

import type { PixelCrop } from 'react-image-crop';

// This function is adapted from the react-image-crop official example.
export async function canvasPreview(
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  crop: PixelCrop,
) {
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('No 2d context');
  }

  // Set canvas size to the cropped area size
  canvas.width = crop.width;
  canvas.height = crop.height;
  
  // Get the scale factor to fit the image to the canvas
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  
  // devicePixelRatio slightly increases sharpness on retina displays
  // but can be omitted if you don't need it.
  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = crop.width * pixelRatio;
  canvas.height = crop.height * pixelRatio;
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.imageSmoothingQuality = 'high';

  // The destination rectangle in the canvas
  const destX = 0;
  const destY = 0;

  // The source rectangle from the original image
  const sourceX = crop.x * scaleX;
  const sourceY = crop.y * scaleY;
  const sourceWidth = crop.width * scaleX;
  const sourceHeight = crop.height * scaleY;

  // Draw the cropped image onto the canvas
  ctx.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    destX,
    destY,
    crop.width,
    crop.height,
  );
}
