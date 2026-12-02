export const undoDepth = 20;

// Undo and redo stacks with a fixed depth. A new push clears the redo stack.
export class UndoHistory<T> {
  private done: T[] = [];
  private undone: T[] = [];

  constructor(private readonly depth = undoDepth) {}

  get canUndo(): boolean {
    return this.done.length > 0;
  }

  get canRedo(): boolean {
    return this.undone.length > 0;
  }

  get size(): number {
    return this.done.length;
  }

  peek(): T | undefined {
    return this.done[this.done.length - 1];
  }

  peekRedo(): T | undefined {
    return this.undone[this.undone.length - 1];
  }

  push(entry: T): void {
    this.done.push(entry);
    if (this.done.length > this.depth) this.done.splice(0, this.done.length - this.depth);
    this.undone.length = 0;
  }

  // Drops the newest entry without making it redoable, for edits that cancel out.
  discard(): T | undefined {
    return this.done.pop();
  }

  undo(): T | undefined {
    const entry = this.done.pop();
    if (entry !== undefined) this.undone.push(entry);
    return entry;
  }

  redo(): T | undefined {
    const entry = this.undone.pop();
    if (entry !== undefined) this.done.push(entry);
    return entry;
  }

  // Puts an entry back on the stack it came from when applying it failed.
  restoreUndo(entry: T): void {
    if (this.undone[this.undone.length - 1] === entry) this.undone.pop();
    this.done.push(entry);
  }

  restoreRedo(entry: T): void {
    if (this.done[this.done.length - 1] === entry) this.done.pop();
    this.undone.push(entry);
  }

  removeWhere(predicate: (entry: T) => boolean): void {
    this.done = this.done.filter(entry => !predicate(entry));
    this.undone = this.undone.filter(entry => !predicate(entry));
  }

  clear(): void {
    this.done.length = 0;
    this.undone.length = 0;
  }
}
