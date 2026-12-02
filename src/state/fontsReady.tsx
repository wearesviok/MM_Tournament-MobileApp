import { createContext, useContext } from 'react';

/** True once Barlow / Barlow Condensed are registered. Set by the root layout. */
export const FontsReadyContext = createContext(false);
export const useFontsReady = () => useContext(FontsReadyContext);

/** True once font loading finished, successfully or not (the app never waits on fonts forever). */
export const FontsSettledContext = createContext(false);
export const useFontsSettled = () => useContext(FontsSettledContext);
