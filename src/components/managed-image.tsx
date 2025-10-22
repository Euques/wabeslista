'use client';

import { useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type ManagedImageProps = ImageProps & {
  wrapperClassName?: string;
  onLoadingStateChange?: (isLoading: boolean) => void;
};

export function ManagedImage({ wrapperClassName, className, onLoadingStateChange, ...props }: ManagedImageProps) {
  const [isLoading, setIsLoading] = useState(true);
  
  const handleLoadingComplete = () => {
    setIsLoading(false);
    if (onLoadingStateChange) {
      onLoadingStateChange(false);
    }
  };

  return (
    <div className={cn("relative h-full w-full", wrapperClassName)}>
      <Image
        className={cn(
          className
        )}
        onLoad={handleLoadingComplete}
        onError={handleLoadingComplete}
        {...props}
      />
    </div>
  );
}
