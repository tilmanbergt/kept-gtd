// Origin: Manuscript (tilmanbergt/manuscript) __tests__/domain/hostQueue.test.ts.
import {HostQueue} from '../../src/domain/hostQueue';

const tick = () => new Promise(resolve => setImmediate(resolve));

describe('HostQueue', () => {
  it('runs jobs one at a time, in order', async () => {
    const queue = new HostQueue();
    const order: string[] = [];
    let finishFirst: () => void = () => undefined;
    queue.queue('a', () => new Promise<void>(resolve => {
      order.push('a start');
      finishFirst = () => {
        order.push('a end');
        resolve();
      };
    }));
    queue.queue('b', async () => {
      order.push('b');
    });
    await tick();
    expect(order).toEqual(['a start']);
    finishFirst();
    await tick();
    await tick();
    expect(order).toEqual(['a start', 'a end', 'b']);
  });

  it('starts nothing while held and catches up on release', async () => {
    const queue = new HostQueue();
    const ran: string[] = [];
    const release = queue.hold();
    queue.queue('a', async () => {
      ran.push('a');
    });
    await tick();
    expect(ran).toEqual([]);
    expect(queue.snapshot()).toMatchObject({queued: 1, held: true, deferredWhileHeld: 1});
    release();
    release();
    await tick();
    expect(ran).toEqual(['a']);
    expect(queue.held).toBe(false);
  });

  it('goes on after a failing job', async () => {
    const failures: string[] = [];
    const queue = new HostQueue(label => failures.push(label));
    const ran: string[] = [];
    queue.queue('bad', async () => {
      throw new Error('boom');
    });
    queue.queue('throws', () => {
      throw new Error('sync');
    });
    queue.queue('good', async () => {
      ran.push('good');
    });
    for (let index = 0; index < 6; index++) {
      await tick();
    }
    expect(failures).toEqual(['bad', 'throws']);
    expect(ran).toEqual(['good']);
    expect(queue.snapshot()).toMatchObject({done: 1, failed: 2});
  });
});
