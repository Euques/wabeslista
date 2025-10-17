export interface Track {
  id: string;
  title: string;
  artist: string;
  url: string;
  coverArt: string;
  duration: number; // in seconds
}

export interface DjProfile {
    id: string;
    displayName: string;
    email: string;
    bio: string;
    genre: string;
    profileImageUrl: string;
}
