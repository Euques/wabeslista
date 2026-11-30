
'use client';
import type { Timestamp } from 'firebase/firestore';
import { z } from 'zod';

export interface LinkItem {
    title: string;
    url: string;
}

export interface NightclubProfile {
    id: string;
    slug: string;
    customDomain?: string;
    name: string;
    email: string | null;
    bio?: string;
    address?: string;
    tags?: string[];
    location?: string;
    profilePictureUrl?: string;
    coverPhotoUrl?: string;
    socials?: {
        instagram?: string;
        facebook?: string;
        tiktok?: string;
        spotify?: string;
        soundcloud?: string;
        twitter?: string;
        youtube?: string;
    };
    whatsapp?: string;
    verified?: boolean;
    isActive?: boolean;
    isSuperAdmin?: boolean;
    eventCount?: number;
    links?: LinkItem[];
    linksAccordionOpen?: boolean;
    lastEventUpdate?: Timestamp | string;
    createdAt?: Timestamp | string;
}

export interface Event {
    id: string;
    clubProfileId: string;
    clubName: string;
    clubSlug: string;
    clubCustomDomain?: string;
    clubProfilePictureUrl?: string;
    clubIsVerified?: boolean;
    clubEventCount?: number;
    title: string;
    date: Timestamp | string;
    venue: string;
    city: string;
    address?: string;
    description?: string;
    flyerUrl?: string;
    url?: string;
    lastUpdatedAt?: Timestamp | string;
}

export interface GuestList {
    id: string;
    title: string;
    description?: string;
    isActive: boolean;
    createdAt: Timestamp | string;
    guestCount?: number;
}

export interface Guest {
    id: string;
    name: string;
    createdAt: Timestamp | string;
}

export const PixelCropSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});
export type PixelCrop = z.infer<typeof PixelCropSchema>;

export const ProcessImageInputSchema = z.object({
  imageDataUri: z.string().describe("The source image as a data URI."),
  crop: PixelCropSchema.describe("The crop parameters for the image."),
  storagePath: z.string().describe("The base path in Firebase Storage to save the image."),
  fileName: z.string().describe("The name of the file to save in Storage."),
  cropEnabled: z.boolean().describe("Whether cropping should be applied."),
});
export type ProcessImageInput = z.infer<typeof ProcessImageInputSchema>;

export const ProcessImageOutputSchema = z.object({
  url: z.string().describe("The public URL of the uploaded image."),
});
export type ProcessImageOutput = z.infer<typeof ProcessImageOutputSchema>;
