'use client';
import type { Timestamp } from 'firebase/firestore';

export interface DjProfile {
    id: string;
    slug: string;
    name: string;
    email: string | null;
    bio?: string;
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
    };
    whatsapp?: string;
    verified?: boolean;
}

export interface Event {
    id: string;
    djProfileId: string;
    djName: string;
    djSlug: string;
    djProfilePictureUrl?: string;
    title: string;
    date: Timestamp | string; // Allow string for serialized dates from server
    venue: string;
    city: string;
    description?: string;
    address?: string;
    flyerUrl?: string;
    url?: string;
}
