// The language the app speaks now, for a component that must be drawn again
// when it changes. Only the root layout needs it: it draws every screen
// again in the new language (src/app/_layout.tsx).
import { useSyncExternalStore } from 'react';
import { getLang, onLangChanged } from './index';

export const useLang = () => useSyncExternalStore(onLangChanged, getLang, getLang);
