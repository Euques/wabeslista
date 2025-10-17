"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Deck } from './deck';
import { Slider } from './ui/slider';
import { Card, CardContent } from './ui/card';
import type { Track } from '@/types';

interface MixerProps {
  initialTracks: [Track, Track];
}

export function Mixer({ initialTracks }: MixerProps) {
  const [deck1Track, setDeck1Track] = useState<Track | null>(initialTracks[0]);
  const [deck2Track, setDeck2Track] = useState<Track | null>(initialTracks[1]);
  const [crossfade, setCrossfade] = useState(0.5); // 0 for deck 1, 1 for deck 2

  const audioContextRef = useRef<AudioContext | null>(null);
  const deck1GainRef = useRef<GainNode | null>(null);
  const deck2GainRef = useRef<GainNode | null>(null);

  const isInitialized = audioContextRef.current !== null;

  const initializeAudio = () => {
    if (!audioContextRef.current) {
      const context = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = context;

      deck1GainRef.current = context.createGain();
      deck2GainRef.current = context.createGain();

      deck1GainRef.current.connect(context.destination);
      deck2GainRef.current.connect(context.destination);
      
      updateGains(0.5); // Initial gain
    }
  };

  const updateGains = (value: number) => {
    if (!deck1GainRef.current || !deck2GainRef.current) return;
    // Use an equal-power crossfade curve
    const gain1 = Math.cos(value * 0.5 * Math.PI);
    const gain2 = Math.cos((1.0 - value) * 0.5 * Math.PI);
    deck1GainRef.current.gain.setValueAtTime(gain1, audioContextRef.current?.currentTime ?? 0);
    deck2GainRef.current.gain.setValueAtTime(gain2, audioContextRef.current?.currentTime ?? 0);
  };

  const handleCrossfadeChange = (value: number[]) => {
    const newCrossfade = value[0];
    setCrossfade(newCrossfade);
    updateGains(newCrossfade);
  };

  return (
    <Card className="h-full flex flex-col bg-card/80 backdrop-blur-sm border-white/10">
      <CardContent className="flex-1 grid grid-rows-[1fr_auto] grid-cols-1 gap-4 p-4">
        {!isInitialized && (
           <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70">
              <button
                  onClick={initializeAudio}
                  className="px-8 py-4 text-xl font-bold tracking-widest uppercase bg-primary text-primary-foreground rounded-lg shadow-lg shadow-primary/50 transition-transform hover:scale-105"
              >
                  Iniciar Estúdio
              </button>
           </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-h-0">
          <Deck 
            deckId="A" 
            track={deck1Track} 
            audioContext={audioContextRef.current}
            outputGainNode={deck1GainRef.current}
          />
          <Deck 
            deckId="B" 
            track={deck2Track}
            audioContext={audioContextRef.current}
            outputGainNode={deck2GainRef.current}
          />
        </div>
        <div className="flex-shrink-0 flex flex-col items-center gap-2 pt-4">
          <label className="text-sm font-medium text-muted-foreground">CROSSFADER</label>
          <div className="w-full max-w-sm flex items-center gap-4">
            <span className="font-bold text-lg text-primary">A</span>
            <Slider
              value={[crossfade]}
              onValueChange={handleCrossfadeChange}
              min={0}
              max={1}
              step={0.01}
              className="w-full"
              disabled={!isInitialized}
            />
            <span className="font-bold text-lg text-accent">B</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
