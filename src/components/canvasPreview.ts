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

  const scaleX = image.naturalWidth / image.width
  const scaleY = image.naturalHeight / image.height
  const pixelRatio = window.devicePixelRatio

  let targetWidth = crop.width;
  let targetHeight = crop.height;

  if (targetWidth > MAX_WIDTH) {
    const aspectRatio = targetWidth / targetHeight;
    targetWidth = MAX_WIDTH;
    targetHeight = targetWidth / aspectRatio;
  }
  
  canvas.width = Math.floor(targetWidth * scaleX * pixelRatio)
  canvas.height = Math.floor(targetHeight * scaleY * pixelRatio)

  ctx.scale(pixelRatio, pixelRatio)
  ctx.imageSmoothingQuality = 'high'

  const cropX = crop.x * scaleX
  const cropY = crop.y * scaleY

  const rotateRads = rotate * TO_RADIANS
  const centerX = image.naturalWidth / 2
  const centerY = image.naturalHeight / 2

  ctx.save()

  ctx.translate(-cropX, -cropY)
  ctx.translate(centerX, centerY)
  ctx.rotate(rotateRads)
  ctx.scale(scale, scale)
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
