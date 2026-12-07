import { Image, type ImageProps } from "expo-image";
import { useState, type ReactNode } from "react";

/** Reset image errors when the URI changes; never leave an empty avatar. */
export function ResilientImage({ uri, fallback, ...props }: ImageProps & { uri?: string | null; fallback: ReactNode }) {
  return <ImageAttempt key={uri ?? "missing"} uri={uri} fallback={fallback} {...props} />;
}

function ImageAttempt({ uri, fallback, ...props }: ImageProps & { uri?: string | null; fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) return <>{fallback}</>;
  return <Image {...props} source={{ uri }} onError={() => setFailed(true)} />;
}
