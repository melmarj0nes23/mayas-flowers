import { useState } from 'react';
import { Flower2 } from 'lucide-react';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'auto' | 'sync';
}

export function EditorialImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  loading = 'eager',
  decoding = 'async',
}: EditorialImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full flex flex-col items-center justify-center bg-[#E9DED3]/70 text-[#493D36]/60 p-6 text-center"
      >
        <Flower2 className="w-6 h-6 stroke-[1.25] mb-2 text-[#777C68]" aria-hidden="true" />
        <span className="font-serif text-sm tracking-wide text-[#493D36]/75">
          Maya&apos;s Floral Studio
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
