// The time, to the minute, for as long as a page is looked at: what waits for
// a tee time opens when it comes, and today becomes tomorrow, with no reload.
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

const MINUTE = 60_000;

export function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const at = Date.now();
      setNow(was => (Math.floor(was / MINUTE) === Math.floor(at / MINUTE) ? was : at));
      // Again just after the phone's clock turns the minute, so «08:00-д нээгдэнэ» gives way at 08:00.
      timer = setTimeout(tick, MINUTE - (at % MINUTE) + 50);
    };
    tick();
    return () => clearTimeout(timer);
  }, []));
  return now;
}
