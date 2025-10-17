"use client";

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Play, Pause, Volume1, Volume2, Rabbit, Turtle, Ear, EarOff, RotateCcw } from 'lucide-react';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Slider } from './ui/slider';
import { Waveform } from './waveform';
import type { Track } from '@/types';
import { cn, formatTime } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';

interface DeckProps {
  deckId: 'A' | 'B';
  track: Track | null;
  audioContext: AudioContext | null;
  outputGainNode: GainNode | null;
}

export function Deck({ deckId, track, audioContext, outputGainNode }: DeckProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [tempo, setTempo] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const deckColor = deckId === 'A' ? 'primary' : 'accent';
  const glowClass = deckId === 'A' ? 'drop-shadow-[0_0_8px_hsl(var(--primary))]' : 'drop-shadow-[0_0_8px_hsl(var(--accent))]';
  
  useEffect(() => {
    if (track && audioContext && outputGainNode) {
      if (!audioRef.current) {
        const audio = new Audio(track.url);
        audio.crossOrigin = "anonymous";
        audioRef.current = audio;
        sourceRef.current = audioContext.createMediaElementSource(audio);
        sourceRef.current.connect(outputGainNode);

        const onLoadedMetadata = () => setDuration(audio.duration);
        const onTimeUpdate = () => setCurrentTime(audio.currentTime);
        const onEnded = () => setIsPlaying(false);

        audio.addEventListener('loadedmetadata', onLoadedMetadata);
        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('ended', onEnded);
        
        return () => {
          audio.removeEventListener('loadedmetadata', onLoadedMetadata);
          audio.removeEventListener('timeupdate', onTimeUpdate);
          audio.removeEventListener('ended', onEnded);
        };
      }
    }
  }, [track, audioContext, outputGainNode]);

  const togglePlayPause = () => {
    if (!audioRef.current || !audioContext) return;
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };
  
  const handleVolumeChange = (value: number[]) => {
    if (!audioRef.current) return;
    const newVolume = value[0];
    setVolume(newVolume);
    audioRef.current.volume = newVolume;
  };

  const handleTempoChange = (value: number[]) => {
    if (!audioRef.current) return;
    const newTempo = value[0];
    setTempo(newTempo);
    audioRef.current.playbackRate = newTempo;
  };

  const resetTempo = () => handleTempoChange([1]);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <Card className={cn("h-full flex flex-col p-3 transition-shadow duration-300", 
        `border-${deckColor}/50`, isPlaying && `shadow-lg shadow-${deckColor}/20`)}>
      <div className="relative aspect-square w-full rounded-md overflow-hidden mb-3">
        {track ? (
            <Image src={track.coverArt} alt={track.title} fill className="object-cover" data-ai-hint="neon turntable" />
        ) : (
            <div className="w-full h-full bg-muted flex items-center justify-center">
                <p className="text-muted-foreground">Load a track</p>
            </div>
        )}
        <div className="absolute top-2 left-2 bg-black/70 px-3 py-1 rounded-full text-2xl font-bold font-headline" style={{color: `hsl(var(--${deckColor}))`}}>{deckId}</div>
      </div>
      
      <div className="flex flex-col flex-1 justify-between">
        <div>
          <h3 className="font-bold text-lg truncate">{track?.title || 'No Track'}</h3>
          <p className="text-sm text-muted-foreground truncate">{track?.artist || '...'}</p>
        </div>
        
        <div className="relative h-16 w-full my-2">
            <Waveform progress={progress} color={`hsl(var(--${deckColor}))`} />
        </div>
        
        <div className="flex justify-between items-center text-xs font-mono text-muted-foreground">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-4">
            <div className="space-y-2">
                <label className="text-xs text-muted-foreground">Volume</label>
                <div className="flex items-center gap-2">
                    <Volume1 className="h-4 w-4"/>
                    <Slider value={[volume]} onValueChange={handleVolumeChange} max={1} step={0.01} disabled={!track}/>
                    <Volume2 className="h-4 w-4"/>
                </div>
            </div>
            <div className="space-y-2">
                <label className="text-xs text-muted-foreground">Tempo</label>
                <div className="flex items-center gap-2">
                    <Turtle className="h-4 w-4"/>
                    <Slider value={[tempo]} onValueChange={handleTempoChange} min={0.5} max={1.5} step={0.01} disabled={!track}/>
                    <Rabbit className="h-4 w-4"/>
                </div>
            </div>
        </div>

        <div className="flex justify-center items-center gap-4 mt-4">
          <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild><Button variant="ghost" size="icon" disabled><EarOff/></Button></TooltipTrigger>
                <TooltipContent><p>Distortion (coming soon)</p></TooltipContent>
            </Tooltip>
            <Tooltip>
                <TooltipTrigger asChild><Button variant="ghost" size="icon" disabled><Ear/></Button></TooltipTrigger>
                <TooltipContent><p>Reverb (coming soon)</p></TooltipContent>
            </Tooltip>
             <Tooltip>
                <TooltipTrigger asChild><Button variant="ghost" size="icon" disabled><RotateCcw/></Button></TooltipTrigger>
                <TooltipContent><p>Echo (coming soon)</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        <div className="flex justify-center items-center gap-4 mt-2">
          <Button
            onClick={togglePlayPause}
            size="lg"
            className={cn(
              'w-24 h-16 rounded-full text-white transition-all duration-300',
              `bg-${deckColor}/50 hover:bg-${deckColor}/70`,
              isPlaying && `bg-${deckColor} ${glowClass}`
            )}
            disabled={!track}
          >
            {isPlaying ? <Pause className="h-8 w-8" /> : <Play className="h-8 w-8" />}
          </Button>
        </div>

      </div>
    </Card>
  );
}
