// Origin: Manuscript (tilmanbergt/manuscript) src/domain/pageWriteGate.ts.
/**
 * Page writes and page reads kept apart (docs/dev/history/technical-design-day-page.md §2.2): a
 * capture job or the write window changes a page in several calls to NOTE - modify, delete,
 * insert, save - while another job may read the same page. A write holds the gate from its first
 * change to its save; a read waits until no write holds it, at most `timeoutMs`.
 *
 * Pure: no device calls; the timer is the platform's.
 */
export type GateWait = {
  /** True when a write held the gate as the wait began. */
  waited: boolean;
  /** True when the wait ended at the timeout with a write still holding the gate. */
  timedOut: boolean;
};

export class PageWriteGate {
  private holders = 0;
  private waiters: Array<() => void> = [];

  get busy(): boolean {
    return this.holders > 0;
  }

  /** Holds the gate; the returned function lets it go (calling it again does nothing). */
  begin(): () => void {
    this.holders += 1;
    let ended = false;
    return () => {
      if (ended) {
        return;
      }
      ended = true;
      this.holders -= 1;
      if (this.holders === 0) {
        const waiting = this.waiters;
        this.waiters = [];
        waiting.forEach(wake => wake());
      }
    };
  }

  /** Resolves once no write holds the gate, or after `timeoutMs`. */
  idle(timeoutMs: number): Promise<GateWait> {
    if (!this.busy) {
      return Promise.resolve({waited: false, timedOut: false});
    }
    return new Promise(resolve => {
      let settled = false;
      const wake = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({waited: true, timedOut: false});
        }
      };
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.waiters = this.waiters.filter(item => item !== wake);
          resolve({waited: true, timedOut: true});
        }
      }, timeoutMs);
      this.waiters.push(wake);
    });
  }
}
