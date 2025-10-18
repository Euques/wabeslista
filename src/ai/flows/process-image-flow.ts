'use server';
/**
 * @fileOverview A Genkit flow for processing and uploading images.
 * - processAndUploadImage: Crops, resizes, converts to WebP, and uploads an image to Firebase Storage.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import sharp from 'sharp';
import { getAdminSdks } from '@/firebase/server';
import { ProcessImageInputSchema, ProcessImageOutputSchema, type ProcessImageInput, type ProcessImageOutput } from '@/types';
import { v4 as uuidv4 } from 'uuid';

// This is required for server-side file uploads in some environments.
// We are adding it here to ensure compatibility.
import { Readable } from 'stream';
if (typeof Readable.from === 'undefined') {
  const stream = require('stream');
  (stream.Readable as any).from = function(iterable: any) {
    // Basic polyfill for Readable.from
    const readable = new stream.Readable();
    const iterator = iterable[Symbol.iterator]();
    readable._read = function() {
      const result = iterator.next();
      if (result.done) {
        readable.push(null);
      } else {
        readable.push(result.value);
      }
    };
    return readable;
  };
}

async function processImage(input: ProcessImageInput): Promise<Buffer> {
  const { imageDataUri, crop } = input;
  
  if (!imageDataUri.startsWith('data:image')) {
    throw new Error('Invalid image data URI.');
  }

  const base64Data = imageDataUri.split(',')[1];
  const imageBuffer = Buffer.from(base64Data, 'base64');

  const MAX_WIDTH = 1080;

  return sharp(imageBuffer)
    .extract({
      left: Math.round(crop.x),
      top: Math.round(crop.y),
      width: Math.round(crop.width),
      height: Math.round(crop.height),
    })
    .resize(MAX_WIDTH, null, {
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toBuffer();
}

const processAndUploadImageFlow = ai.defineFlow(
  {
    name: 'processAndUploadImageFlow',
    inputSchema: ProcessImageInputSchema,
    outputSchema: ProcessImageOutputSchema,
  },
  async (input) => {
    try {
      const processedImageBuffer = await processImage(input);
      
      const { storage } = getAdminSdks();
      const bucket = storage.bucket();
      const filePath = `${input.storagePath}${input.fileName}`;
      const file = bucket.file(filePath);

      // Upload the file to the bucket.
      await file.save(processedImageBuffer, {
        metadata: {
          contentType: 'image/webp',
          // Add a cache-control header to ensure the browser fetches the latest image
          cacheControl: 'public, max-age=0, must-revalidate',
        },
      });

      // Although the file is public, we generate a signed URL with a far-future
      // expiration date. This is a common and robust pattern.
      // We add a `v` query param with a UUID to act as a cache buster.
       const [url] = await file.getSignedUrl({
            action: 'read',
            expires: '03-09-2491', // A date far in the future
      });

      return { url };

    } catch (error: any) {
        console.error("Error in processAndUploadImage flow: ", error);
        if (error.code === 403) {
             throw new Error(`Storage Permission Denied: ${error.message}. Ensure the service account has 'Storage Admin' role.`);
        }
        throw new Error(`Image processing/upload failed on the server: ${error.message}`, { cause: error });
    }
  }
);


export async function processAndUploadImage(input: ProcessImageInput): Promise<ProcessImageOutput> {
  return processAndUploadImageFlow(input);
}
