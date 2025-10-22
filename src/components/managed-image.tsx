'use client';

import { useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type ManagedImageProps = ImageProps & {
  wrapperClassName?: string;
};

export function ManagedImage({ wrapperClassName, className, ...props }: ManagedImageProps) {
  const [isLoading, setIsLoading] = useState(true);

  return (
    <div className={cn("relative h-full w-full", wrapperClassName)}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-900/50">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}
      <Image
        className={cn(
          className,
          "transition-opacity duration-300",
          isLoading ? 'opacity-0' : 'opacity-100'
        )}
        onLoad={() => setIsLoading(false)}
        onError={() => setIsLoading(false)} // Also stop loading on error
        {...props}
      />
    </div>
  );
}
