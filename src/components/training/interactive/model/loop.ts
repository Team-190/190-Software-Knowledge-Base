/** One job in the 20 ms loop: what it needs, and what it makes. */
export type Job = { name: string; reads?: string[]; writes?: string[] };
export type Done = { job: Job; /** Loop each thing it read was made in. */ read: Record<string, number>; stale: string[] };

/**
 * Runs the jobs in order for some loops, remembering which loop every value was made in. A value from an
 * earlier loop is stale: that job is working with old news. `fresh` values come from outside (the sensors).
 */
export function runLoops(jobs: Job[], loops: number): Done[][] {
  const made: Record<string, number> = {};
  return Array.from({ length: loops }, (_, n) =>
    jobs.map((job) => {
      const read = Object.fromEntries((job.reads ?? []).map((r) => [r, made[r] ?? -1]));
      const stale = Object.keys(read).filter((r) => read[r] < n);
      // A job that worked with old values makes old values.
      const age = Math.min(n, ...Object.values(read));
      for (const w of job.writes ?? []) made[w] = age;
      return { job, read, stale };
    }),
  );
}
/** Loops between a sensor changing and the last job acting on it. */
export const delay = (jobs: Job[]): number => {
  const last = runLoops(jobs, 12).at(-1)!;
  return 11 - Math.min(11, ...last.flatMap((d) => Object.values(d.read)));
};
