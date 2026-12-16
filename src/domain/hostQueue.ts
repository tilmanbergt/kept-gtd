// Origin: Manuscript (tilmanbergt/manuscript) src/domain/hostQueue.ts.
/**
 * A queue of jobs that run one at a time and wait while held
 * (docs/dev/history/technical-design-day-page.md §2.2, §4): the plugin's own requests to NOTE
 * while the pen writes - point reads, recognition, restyles. No timers: they stop while the
 * plugin's view is closed (supernote-host-facts.md). A job starts when the one before has settled
 * and nothing holds the queue. Pure.
 */
type Job = {label: string; run: () => Promise<unknown>};

export class HostQueue {
  private jobs: Job[] = [];
  private running = false;
  private holds = 0;
  private counts = {deferredWhileHeld: 0, done: 0, failed: 0};

  constructor(private readonly onFailure: (label: string, error: unknown) => void = () => undefined) {}

  /** Queues `run`; it starts once the jobs before it are done and nothing holds the queue. */
  queue(label: string, run: () => Promise<unknown>): void {
    if (this.holds > 0) {
      this.counts.deferredWhileHeld += 1;
    }
    this.jobs.push({label, run});
    this.pump();
  }

  /** Holds the queue: no new job starts until every hold is released. Returns the release, safe to call twice. */
  hold(): () => void {
    this.holds += 1;
    let released = false;
    return () => {
      if (released) {
        return;
      }
      released = true;
      this.holds = Math.max(0, this.holds - 1);
      this.pump();
    };
  }

  get held(): boolean {
    return this.holds > 0;
  }

  snapshot(): Record<string, number | boolean> {
    return {queued: this.jobs.length, running: this.running, held: this.holds > 0, ...this.counts};
  }

  private pump(): void {
    if (this.running || this.holds > 0) {
      return;
    }
    const job = this.jobs.shift();
    if (!job) {
      return;
    }
    this.running = true;
    let settled: Promise<unknown>;
    try {
      settled = job.run();
    } catch (error) {
      // silent: a job that throws before its promise is handed on as a rejection, reported by onFailure
      settled = Promise.reject(error);
    }
    settled
      .then(
        () => {
          this.counts.done += 1;
        },
        error => {
          this.counts.failed += 1;
          this.onFailure(job.label, error);
        },
      )
      .finally(() => {
        this.running = false;
        this.pump();
      });
  }
}
