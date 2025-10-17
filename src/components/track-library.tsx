"use client"

import { Upload, Plus, Music2, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, doc, setDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { Track } from '@/types';
import { allTracks as initialTracks } from '@/data/tracks';


export function TrackLibrary() {
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, "tracks"));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const tracksData: Track[] = [];
      querySnapshot.forEach((doc) => {
        tracksData.push({ id: doc.id, ...doc.data() } as Track);
      });
      setTracks(tracksData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching tracks: ", error);
      // Se houver um erro, como a coleção não existir,
      // inicializamos com uma lista vazia para que o usuário possa usar o seed.
      setTracks([]);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      console.log('Uploading files:', files);
      // Here you would handle the file upload to Firebase Storage
    }
  };

  const seedFirestore = async () => {
    setLoading(true);
    try {
      const promises = initialTracks.map(track => {
        const trackRef = doc(db, "tracks", track.id);
        return setDoc(trackRef, track, { merge: true });
      });
      await Promise.all(promises);
      console.log("Firestore seeded successfully!");
    } catch (error) {
      console.error("Error seeding Firestore: ", error);
    }
    // O listener do onSnapshot irá atualizar a UI, então não precisamos setLoading(false) aqui.
  };

  return (
    <Card className="h-full flex flex-col bg-card/80 backdrop-blur-sm border-white/10">
      <CardHeader>
        <CardTitle>Track Library</CardTitle>
        <CardDescription>Your personal collection of tracks.</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col gap-4 overflow-y-auto">
        <div className="flex items-center justify-between">
           <Button variant="outline" asChild>
                <label htmlFor="track-upload" className="cursor-pointer flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    <span>Upload Tracks</span>
                </label>
            </Button>
            <input
                type="file"
                id="track-upload"
                multiple
                accept="audio/*"
                className="hidden"
                onChange={handleUpload}
            />
             <Button variant="secondary" onClick={seedFirestore} disabled={loading && tracks === null}>
                {loading && tracks === null ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Seed Firestore
            </Button>
        </div>
        
        <div className="flex-1 space-y-3 pr-2">
            {loading && (
              <div className="flex justify-center items-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            )}
            {!loading && tracks && tracks.map((track) => (
                <div key={track.id} className="flex items-center gap-4 p-2 rounded-md hover:bg-white/5 transition-colors">
                    <Image src={track.coverArt} alt={track.title} width={48} height={48} className="rounded-md w-12 h-12 object-cover" data-ai-hint="dj mixing" />
                    <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{track.title}</p>
                        <p className="text-sm text-muted-foreground truncate">{track.artist}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="shrink-0">
                        <Plus className="w-4 h-4" />
                    </Button>
                </div>
            ))}
            {!loading && tracks && tracks.length === 0 && (
                 <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground border-2 border-dashed border-white/10 rounded-lg p-8">
                    <Music2 className="w-12 h-12 mb-4" />
                    <h3 className="font-semibold text-lg text-foreground">Your library is empty</h3>
                    <p>Click "Seed Firestore" to add initial tracks.</p>
                </div>
            )}
        </div>
      </CardContent>
    </Card>
  );
}
