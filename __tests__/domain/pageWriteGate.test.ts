// Origin: Manuscript (tilmanbergt/manuscript) __tests__/domain/pageWriteGate.test.ts.
import {PageWriteGate} from '../../src/domain/pageWriteGate';

describe('PageWriteGate', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is idle at once when nothing is being written', async () => {
    const gate = new PageWriteGate();
    await expect(gate.idle(1000)).resolves.toEqual({waited: false, timedOut: false});
  });

  it('lets a read wait until the write has ended', async () => {
    const gate = new PageWriteGate();
    const end = gate.begin();
    let done = false;
    const waiting = gate.idle(10_000).then(result => {
      done = true;
      return result;
    });
    await Promise.resolve();
    expect(done).toBe(false);
    expect(gate.busy).toBe(true);
    end();
    await expect(waiting).resolves.toEqual({waited: true, timedOut: false});
    expect(gate.busy).toBe(false);
  });

  it('waits for every write, and an end called twice counts once', async () => {
    const gate = new PageWriteGate();
    const first = gate.begin();
    const second = gate.begin();
    first();
    first();
    expect(gate.busy).toBe(true);
    second();
    expect(gate.busy).toBe(false);
  });

  it('gives up after the timeout', async () => {
    const gate = new PageWriteGate();
    gate.begin();
    const waiting = gate.idle(5000);
    jest.advanceTimersByTime(5000);
    await expect(waiting).resolves.toEqual({waited: true, timedOut: true});
  });
});
