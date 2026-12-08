export class AsyncRoomQueue {
  private tail: Promise<void> = Promise.resolve();

  enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.tail.then(task);
    // Keep the queue alive even if one task throws an error
    this.tail = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}