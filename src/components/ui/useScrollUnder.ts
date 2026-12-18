import { useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';

type Box = ComponentRef<typeof View>;

/** Web only (see useScrollUnder.web.ts). */
export const useScrollUnder = (): RefObject<Box | null> => useRef<Box | null>(null);
