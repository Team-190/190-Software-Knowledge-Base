import { useEffect, useState } from 'react';

/**
 * Whether this browser last signed in to the training server as a mentor, so the navbar can show
 * mentors their button without asking the server on every page. It only decides what's shown: the
 * server checks every request for the page's data.
 */
const KEY = 'frc190-mentor';
const CHANGED = 'frc190-mentor-changed';

export function rememberMentor(mentor: boolean): void {
  if (mentor) localStorage.setItem(KEY, '1');
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(CHANGED));
}

/** False until the page is up, so the built page never has the button in it. */
export function useIsMentor(): boolean {
  const [mentor, setMentor] = useState(false);
  useEffect(() => {
    const read = () => setMentor(localStorage.getItem(KEY) === '1');
    read();
    window.addEventListener(CHANGED, read);
    window.addEventListener('storage', read); // another tab signed in or out
    return () => {
      window.removeEventListener(CHANGED, read);
      window.removeEventListener('storage', read);
    };
  }, []);
  return mentor;
}
