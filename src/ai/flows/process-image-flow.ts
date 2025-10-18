'use server';
/**
 * @fileOverview A Genkit flow for processing and uploading images.
 * - processAndUploadImage: Crops, resizes, converts to WebP, and uploads an image to Firebase Storage.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import sharp from 'sharp';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { firebaseConfig } from '@/firebase/config';

// Initialize Firebase App for server-side usage
function getFirebaseApp() {
  if (getApps().length) {
    return getApp();
  }
  return initializeApp(firebaseConfig);
}

const PixelCropSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  unit: z.string(),
});

export const ProcessImageInputSchema = z.object({
  imageDataUri: z.string().describe("The source image as a data URI."),
  crop: PixelCropSchema.describe("The crop parameters for the image."),
  storagePath: z.string().describe("The base path in Firebase Storage to save the image."),
  fileName: z.string().describe("The name of the file to save in Storage."),
});

export const ProcessImageOutputSchema = z.object({
  url: z.string().describe("The public URL of the uploaded image."),
});

export type ProcessImageInput = z.infer<typeof ProcessImageInputSchema>;
export type ProcessImageOutput = z.infer<typeof ProcessImageOutputSchema>;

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
    .resize(MAX_WIDTH, null, { // Resize to max width, maintaining aspect ratio
      withoutEnlargement: true, // Don't enlarge if image is smaller than MAX_WIDTH
    })
    .webp({ quality: 80 }) // Convert to WebP with 80% quality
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

      const app = getFirebaseApp();
      const storage = getStorage(app);
      const imageRef = ref(storage, `${input.storagePath}${input.fileName}`);
      
      const snapshot = await uploadBytes(imageRef, processedImageBuffer, {
        contentType: 'image/webp',
      });

      const downloadUrl = await getDownloadURL(snapshot.ref);

      return { url: downloadUrl };

    } catch (error: any) {
        console.error("Error in processAndUploadImage flow: ", error);
        // Re-throw the error so the client can catch it.
        // Genkit will wrap this in a way the client can understand.
        if(error.name === 'FirebaseError') {
             throw new Error(`Storage Error: ${error.code}. Check your storage rules.`, { cause: error });
        }
        throw new Error(`Image processing failed: ${error.message}`, { cause: error });
    }
  }
);


export async function processAndUploadImage(input: ProcessImageInput): Promise<ProcessImageOutput> {
  return processAndUploadImageFlow(input);
}
