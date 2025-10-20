'use server';
/**
 * @fileOverview Image processing and uploading flow.
 *
 * - processImage - A function that handles cropping, converting, and uploading an image.
 * - ProcessImageInput - The input type for the processImage function.
 * - ProcessImageOutput - The return type for the processImage function.
 */

import { ai } from '@/ai/genkit';
import { ProcessImageInputSchema, ProcessImageOutputSchema, type ProcessImageInput } from '@/types';
import sharp from 'sharp';
import { getAdminSdks } from '@/firebase/server';

async function processAndUploadImage(input: ProcessImageInput): Promise<string> {
    const { imageDataUri, crop, storagePath, fileName, cropEnabled } = input;
    
    // Extract image data from data URI
    const base64Data = imageDataUri.split(',')[1];
    if (!base64Data) {
        throw new Error('Invalid image data URI.');
    }
    const imageBuffer = Buffer.from(base64Data, 'base64');

    let processedImageBuffer: Buffer;

    if (cropEnabled) {
        // Use sharp to crop and convert the image
        processedImageBuffer = await sharp(imageBuffer)
            .extract({
                left: Math.round(crop.x),
                top: Math.round(crop.y),
                width: Math.round(crop.width),
                height: Math.round(crop.height),
            })
            .webp({ quality: 80 })
            .toBuffer();
    } else {
        // Just convert to webp if cropping is disabled
         processedImageBuffer = await sharp(imageBuffer)
            .webp({ quality: 80 })
            .toBuffer();
    }

    // Upload to Firebase Storage
    const { storage } = getAdminSdks();
    const bucket = storage.bucket();
    const filePath = `${storagePath}${fileName}`;
    const file = bucket.file(filePath);

    await file.save(processedImageBuffer, {
        metadata: {
            contentType: 'image/webp',
        },
    });

    // Return the public URL
    return file.publicUrl();
}


export async function processImage(
  input: ProcessImageInput
): Promise<ProcessImageOutputSchema> {
  return processImageFlow(input);
}


const processImageFlow = ai.defineFlow(
  {
    name: 'processImageFlow',
    inputSchema: ProcessImageInputSchema,
    outputSchema: ProcessImageOutputSchema,
  },
  async (input) => {
    const imageUrl = await processAndUploadImage(input);
    return { url: imageUrl };
  }
);
