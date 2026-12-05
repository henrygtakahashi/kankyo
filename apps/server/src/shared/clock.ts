/** The source of time for everything that expires or repeats. Injected so tests can move it. */
export interface Clock {
  /** Milliseconds since the Unix epoch. */
  now(): number;
  /** Runs `run` once, `ms` from now; returns a function that cancels it. */
  after(ms: number, run: () => void): () => void;
}

export const systemClock: Clock = {
  now: () => Date.now(),
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    // A pending poll never keeps the process alive on its own.
    timer.unref();
    return () => clearTimeout(timer);
  },
};

export const unixSeconds = (clock: Clock): number => Math.floor(clock.now() / 1000);
