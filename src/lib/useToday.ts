import { useEffect, useState } from 'react';
import { todayISO } from './dates.ts';

/** Today's date, kept current if the app stays open past midnight or comes back from the background. */
export function useToday(): string {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const check = () => setToday(todayISO());
    const t = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, []);
  return today;
}
