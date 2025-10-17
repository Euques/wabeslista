export interface DjProfile {
    id: string;
    slug?: string;
    name?: string;
    email?: string;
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
}

export interface Event {
    id: string;
    djProfileId: string;
    djName: string;
    djSlug: string;
    djProfilePictureUrl?: string;
    title: string;
    date: string; // ISO 8601 format
    location: string;
    description?: string;
    address?: string;
    genre?: string;
    flyerUrl?: string;
}
