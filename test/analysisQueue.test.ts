import { describe, expect, it } from 'vitest';
import {
  AnalysisQueue,
  isAnalysisQueueCanceledError,
  isAnalysisQueueStaleError,
} from '../src/utils/analysisQueue';

const deferred = <T = void>() => {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('AnalysisQueue', () => {
  it('runs pending jobs by priority after the active job finishes', async () => {
    const queue = new AnalysisQueue();
    const gate = deferred();
    const events: string[] = [];

    const first = queue.enqueue({
      id: 'first',
      group: 'background',
      priority: 1,
      run: async () => {
        events.push('first');
        await gate.promise;
        return 'first';
      },
    });
    const low = queue.enqueue({
      id: 'low',
      group: 'background',
      priority: 1,
      run: async () => {
        events.push('low');
        return 'low';
      },
    });
    const high = queue.enqueue({
      id: 'high',
      group: 'background',
      priority: 10,
      run: async () => {
        events.push('high');
        return 'high';
      },
    });

    await flush();
    expect(events).toEqual(['first']);
    gate.resolve();
    await Promise.all([first, high, low]);
    expect(events).toEqual(['first', 'high', 'low']);
  });

  it('starts preempting jobs immediately and suppresses canceled results', async () => {
    const queue = new AnalysisQueue();
    const lowGate = deferred<string>();
    const events: string[] = [];

    const low = queue.enqueue({
      id: 'full-game',
      group: 'background',
      priority: 1,
      run: async ({ signal }) => {
        events.push('low-start');
        const result = await lowGate.promise;
        signal.throwIfAborted();
        events.push('low-finish');
        return result;
      },
    });

    await flush();

    const high = queue.enqueue({
      id: 'live',
      group: 'interactive',
      priority: 100,
      preempt: true,
      run: async () => {
        events.push('high-start');
        return 'high';
      },
    });

    await expect(high).resolves.toBe('high');
    lowGate.resolve('low');
    await expect(low).rejects.toSatisfy(isAnalysisQueueCanceledError);
    expect(events).toEqual(['low-start', 'high-start']);
  });

  it('does not cancel an active hover-probe when interactive preempts; waits then runs', async () => {
    const queue = new AnalysisQueue();
    const probeGate = deferred<string>();
    const events: string[] = [];

    const probe = queue.enqueue({
      id: 'hover-probe:test',
      group: 'hover-probe',
      priority: 40,
      run: async ({ signal }) => {
        events.push('probe-start');
        const result = await probeGate.promise;
        signal.throwIfAborted();
        events.push('probe-finish');
        return result;
      },
    });

    await flush();
    expect(events).toEqual(['probe-start']);

    const live = queue.enqueue({
      id: 'live',
      group: 'interactive',
      priority: 100,
      preempt: true,
      run: async () => {
        events.push('live-start');
        return 'live';
      },
    });

    await flush();
    // Interactive must wait — not abort the probe, and not run a second engine.
    expect(events).toEqual(['probe-start']);
    expect(queue.getSnapshot().active.map((j) => j.group)).toEqual(['hover-probe']);
    expect(queue.getSnapshot().pending.map((j) => j.group)).toEqual(['interactive']);

    probeGate.resolve('probe');
    await expect(probe).resolves.toBe('probe');
    await expect(live).resolves.toBe('live');
    expect(events).toEqual(['probe-start', 'probe-finish', 'live-start']);
  });

  it('does not cancel an active tenuki probe when interactive preempts', async () => {
    const queue = new AnalysisQueue();
    const tenukiGate = deferred<string>();
    const events: string[] = [];

    const tenuki = queue.enqueue({
      id: 'tenuki:test',
      group: 'tenuki',
      priority: 60,
      run: async ({ signal }) => {
        events.push('tenuki-start');
        const result = await tenukiGate.promise;
        signal.throwIfAborted();
        events.push('tenuki-finish');
        return result;
      },
    });

    await flush();

    const live = queue.enqueue({
      id: 'live',
      group: 'interactive',
      priority: 100,
      preempt: true,
      run: async () => {
        events.push('live-start');
        return 'live';
      },
    });

    await flush();
    expect(events).toEqual(['tenuki-start']);

    tenukiGate.resolve('tenuki');
    await expect(tenuki).resolves.toBe('tenuki');
    await expect(live).resolves.toBe('live');
    expect(events).toEqual(['tenuki-start', 'tenuki-finish', 'live-start']);
  });

  it('lets hover-probe preempt interactive so short PV enrichment is not stuck behind deepening', async () => {
    const queue = new AnalysisQueue();
    const liveGate = deferred<string>();
    const events: string[] = [];

    const live = queue.enqueue({
      id: 'live',
      group: 'interactive',
      priority: 100,
      preempt: true,
      run: async ({ signal }) => {
        events.push('live-start');
        const result = await liveGate.promise;
        signal.throwIfAborted();
        events.push('live-finish');
        return result;
      },
    });

    await flush();
    expect(events).toEqual(['live-start']);

    const probe = queue.enqueue({
      id: 'hover-probe:enrich',
      group: 'hover-probe',
      priority: 40,
      preempt: true,
      run: async () => {
        events.push('probe-start');
        return 'probe';
      },
    });

    await expect(probe).resolves.toBe('probe');
    liveGate.resolve('live');
    await expect(live).rejects.toSatisfy(isAnalysisQueueCanceledError);
    expect(events).toEqual(['live-start', 'probe-start']);
  });

  it('does not let hover-probe preempt a higher-priority non-interactive job', async () => {
    const queue = new AnalysisQueue();
    const aiGate = deferred<string>();
    const events: string[] = [];

    const ai = queue.enqueue({
      id: 'ai-move',
      group: 'ai-move',
      priority: 70,
      run: async ({ signal }) => {
        events.push('ai-start');
        const result = await aiGate.promise;
        signal.throwIfAborted();
        events.push('ai-finish');
        return result;
      },
    });

    await flush();

    const probe = queue.enqueue({
      id: 'hover-probe:wait',
      group: 'hover-probe',
      priority: 40,
      preempt: true,
      run: async () => {
        events.push('probe-start');
        return 'probe';
      },
    });

    await flush();
    expect(events).toEqual(['ai-start']);
    expect(queue.getSnapshot().pending.map((j) => j.group)).toEqual(['hover-probe']);

    aiGate.resolve('ai');
    await expect(ai).resolves.toBe('ai');
    await expect(probe).resolves.toBe('probe');
    expect(events).toEqual(['ai-start', 'ai-finish', 'probe-start']);
  });

  it('rejects stale results when a newer job claims the same stale key', async () => {
    const queue = new AnalysisQueue();
    const gate = deferred<string>();

    const oldJob = queue.enqueue({
      id: 'old-live',
      group: 'interactive',
      priority: 100,
      staleKey: 'live',
      run: async () => gate.promise,
    });

    const newJob = queue.enqueue({
      id: 'new-live',
      group: 'interactive',
      priority: 100,
      staleKey: 'live',
      run: async () => 'new',
    });

    gate.resolve('old');
    await expect(oldJob).rejects.toSatisfy(isAnalysisQueueStaleError);
    await expect(newJob).resolves.toBe('new');
  });

  it('reuses cached results by cache key', async () => {
    const queue = new AnalysisQueue();
    let runs = 0;

    const first = await queue.enqueue({
      id: 'cache-one',
      group: 'interactive',
      priority: 1,
      cacheKey: 'position-a',
      run: async () => {
        runs++;
        return { visits: 100 };
      },
    });
    const second = await queue.enqueue({
      id: 'cache-two',
      group: 'interactive',
      priority: 1,
      cacheKey: 'position-a',
      run: async () => {
        runs++;
        return { visits: 200 };
      },
    });

    expect(first).toEqual({ visits: 100 });
    expect(second).toEqual({ visits: 100 });
    expect(runs).toBe(1);
    expect(queue.getCacheSize()).toBe(1);
  });

  it('reports cache size changes', async () => {
    const queue = new AnalysisQueue();
    const sizes: number[] = [];
    const unsubscribe = queue.subscribeCacheSize((size) => sizes.push(size));

    await queue.enqueue({
      id: 'cache-one',
      group: 'interactive',
      priority: 1,
      cacheKey: 'position-a',
      run: async () => ({ visits: 100 }),
    });
    await queue.enqueue({
      id: 'cache-two',
      group: 'interactive',
      priority: 1,
      cacheKey: 'position-b',
      run: async () => ({ visits: 200 }),
    });

    expect(queue.getCacheSize()).toBe(2);
    queue.clearCache();
    expect(queue.getCacheSize()).toBe(0);
    expect(sizes).toEqual([0, 1, 2, 0]);

    unsubscribe();
  });

  it('can bypass a cached result while keeping the cache key updated', async () => {
    const queue = new AnalysisQueue();
    let runs = 0;

    const first = await queue.enqueue({
      id: 'cache-one',
      group: 'interactive',
      priority: 1,
      cacheKey: 'position-a',
      run: async () => {
        runs++;
        return { visits: 100 };
      },
    });
    const refreshed = await queue.enqueue({
      id: 'cache-refresh',
      group: 'interactive',
      priority: 1,
      cacheKey: 'position-a',
      bypassCache: true,
      run: async () => {
        runs++;
        return { visits: 200 };
      },
    });
    const reusedRefresh = await queue.enqueue({
      id: 'cache-two',
      group: 'interactive',
      priority: 1,
      cacheKey: 'position-a',
      run: async () => {
        runs++;
        return { visits: 300 };
      },
    });

    expect(first).toEqual({ visits: 100 });
    expect(refreshed).toEqual({ visits: 200 });
    expect(reusedRefresh).toEqual({ visits: 200 });
    expect(runs).toBe(2);
  });

  /**
   * The engine client's `analyze()` is not async and opens with a synchronous
   * throw once its worker has crashed -- so the request right after a crash
   * threw before any promise existed. That skipped the whole chain that frees
   * the queue: the job stayed in `active`, its caller never settled, and since
   * `pump` will not start anything while a job is active, every later request
   * sat in `pending` for the rest of the session, silently.
   *
   * The client already fails its in-flight promises on a crash for exactly this
   * reason. This is the other half.
   */
  it('survives a run that throws before returning a promise', async () => {
    const queue = new AnalysisQueue();

    const failed = queue.enqueue<string>({
      id: 'crashed',
      group: 'background',
      priority: 1,
      run: () => {
        throw new Error('KataGo worker crashed');
      },
    });
    await expect(failed).rejects.toThrow('KataGo worker crashed');

    // The queue has to be usable afterwards, which is the part that broke.
    const after = await queue.enqueue<string>({
      id: 'after',
      group: 'background',
      priority: 1,
      run: async () => 'ran',
    });
    expect(after).toBe('ran');
    // A job leaves `active` in the `finally`, one microtask after the `then`
    // that resolved its caller, so let that run before reading the snapshot.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(queue.getSnapshot()).toEqual({ active: [], pending: [] });
  });
});
