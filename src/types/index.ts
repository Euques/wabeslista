export interface DjProfile {
    id: string;
    displayName?: string;
    email?: string;
    bio?: string;
    genre?: string;
    coverPhotoUrl?: string;
}

export interface Event {
    id: string;
    djProfileId: string;
    djName: string;
    djCoverPhotoUrl?: string;
    title: string;
    date: string; // ISO 8601 format
    location: string;
    description?: string;
}
