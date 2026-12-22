import { useState, type ReactNode } from 'react';
import { useCan } from '@/hooks/use-me';

export function AppIcon({
  src,
  size,
  children,
}: {
  src?: string | null;
  size: number;
  children: ReactNode;
}) {
  const can = useCan();
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src || (src.startsWith('/api/v1/icons/') && !can('icon:read')))
    return children;
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className="object-contain"
      onError={() => setFailed(src)}
    />
  );
}
