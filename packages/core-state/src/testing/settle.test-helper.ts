const SETTLE_TURNS = 5;

// Fakes resolve immediately, so a few macrotask turns drain every pending promise.
export async function settle(): Promise<void> {
  for (let i = 0; i < SETTLE_TURNS; i++) {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
  }
}
