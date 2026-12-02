export type CommandFailure = number | 'rejected';
export type Command = () => Promise<number>;

export interface CommandQueue {
  readonly send: (kind: string, command: Command) => void;
  readonly sendInOrder: (kind: string, command: Command) => void;
}

interface Waiting {
  readonly kind: string;
  readonly coalesces: boolean;
  command: Command;
}

export function createCommandQueue(
  ok: number,
  onResult: (failure: CommandFailure | null) => void,
): CommandQueue {
  const waiting: Waiting[] = [];
  let running = false;

  async function runOne(command: Command): Promise<void> {
    try {
      const result = await command();
      onResult(result === ok ? null : result);
    } catch {
      onResult('rejected');
    }
  }

  async function drain(): Promise<void> {
    running = true;
    for (let next = waiting.shift(); next; next = waiting.shift())
      await runOne(next.command);
    running = false;
  }

  function sameKindSinceLastBarrier(kind: string): Waiting | undefined {
    for (let i = waiting.length - 1; i >= 0; i -= 1) {
      const entry = waiting[i];
      if (!entry?.coalesces) return undefined;
      if (entry.kind === kind) return entry;
    }
    return undefined;
  }

  function enqueue(entry: Waiting): void {
    waiting.push(entry);
    if (!running) void drain();
  }

  return {
    send: (kind, command) => {
      const queued = sameKindSinceLastBarrier(kind);
      if (queued) queued.command = command;
      else enqueue({ kind, coalesces: true, command });
    },
    sendInOrder: (kind, command) => {
      enqueue({ kind, coalesces: false, command });
    },
  };
}
