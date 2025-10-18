'use client';
import { PixelCrop } from 'react-image-crop'

const TO_RADIANS = Math.PI / 180
const MAX_WIDTH = 1080;

export async function canvasPreview(
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  crop: PixelCrop,
  scale = 1,
  rotate = 0,
) {
  const ctx = canvas.getContext('2d')

  if (!ctx) {
    throw new Error('No 2d context')
  }

  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;

  // devicePixelRatio slightly increases sharpness on retina displays
  // but can trigger issues when the canvas is too large.
  // const pixelRatio = window.devicePixelRatio || 1;
  const pixelRatio = 1;

  // Determine the scale factor to resize the cropped image to MAX_WIDTH
  const cropWidth = crop.width * scaleX;
  const cropHeight = crop.height * scaleY;
  
  let targetWidth = cropWidth;
  let targetHeight = cropHeight;

  if (targetWidth > MAX_WIDTH) {
    const downscaleFactor = MAX_WIDTH / targetWidth;
    targetWidth = MAX_WIDTH;
    targetHeight = targetHeight * downscaleFactor;
  }
  
  canvas.width = Math.floor(targetWidth * pixelRatio);
  canvas.height = Math.floor(targetHeight * pixelRatio);

  ctx.scale(pixelRatio, pixelRatio);
  ctx.imageSmoothingQuality = 'high';
  // Adjust scale to match the target dimensions
  const finalScale = targetWidth / cropWidth;

  const cropX = crop.x * scaleX
  const cropY = crop.y * scaleY

  const rotateRads = rotate * TO_RADIANS
  const centerX = image.naturalWidth / 2
  const centerY = image.naturalHeight / 2

  ctx.save()

  // 5. Move the crop origin to the canvas origin (0,0)
  ctx.translate(-cropX * finalScale, -cropY * finalScale);
  // 4. Scale the image
  ctx.scale(finalScale, finalScale);
  // 3. Move the origin to the center of the original image
  ctx.translate(centerX, centerY)
  // 2. Rotate around the origin
  ctx.rotate(rotateRads)
  // 1. Move the center of the image to the origin (0,0)
  ctx.translate(-centerX, -centerY)
  
  ctx.drawImage(
    image,
    0,
    0,
    image.naturalWidth,
    image.naturalHeight,
  )

  ctx.restore()
}
    