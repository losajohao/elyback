import type { Writable } from 'node:stream';

export interface InteractiveInput {
  readonly isTTY?: boolean;
  on(event: 'data' | 'close', listener: (chunk?: Buffer) => void): this;
  off(event: 'data' | 'close', listener: (chunk?: Buffer) => void): this;
  pause(): this;
  resume(): this;
  setRawMode?(mode: boolean): void;
}

export interface InteractiveOutput extends Writable {
  readonly isTTY?: boolean;
}

interface PendingQuestion {
  hidden: boolean;
  resolve(answer: string): void;
  reject(error: Error): void;
  value: string;
}

export class TerminalPrompter {
  private pending: PendingQuestion | undefined;
  private failure: Error | undefined;
  private closed = false;
  private ignoreNextLineFeed = false;

  constructor(
    private readonly input: InteractiveInput,
    private readonly output: InteractiveOutput,
  ) {
    if (
      !input.isTTY ||
      !output.isTTY ||
      typeof input.setRawMode !== 'function'
    ) {
      throw new Error('Interactive input and output terminals are required.');
    }
    input.setRawMode(true);
    input.resume();
    input.on('data', this.handleData);
    input.on('close', this.handleClose);
  }

  ask(prompt: string, hidden = false): Promise<string> {
    if (this.closed) {
      return Promise.reject(new Error('Interactive input is closed.'));
    }
    if (this.failure) return Promise.reject(this.failure);
    if (this.pending) {
      return Promise.reject(new Error('Another terminal question is active.'));
    }

    return new Promise((resolve, reject) => {
      this.pending = { hidden, resolve, reject, value: '' };
      this.output.write(prompt);
    });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.input.off('data', this.handleData);
    this.input.off('close', this.handleClose);
    this.input.setRawMode?.(false);
    this.input.pause();
    if (this.pending) {
      this.pending.reject(new Error('Interactive input was closed.'));
      this.pending = undefined;
    }
  }

  private readonly handleClose = (): void => {
    this.cancel(new Error('Interactive input was closed.'));
  };

  private readonly handleData = (chunk?: Buffer): void => {
    if (!chunk) return;
    for (const character of chunk.toString()) {
      if (character === '\u0003') {
        this.cancel(new Error('Cancelled with Ctrl+C.'));
        return;
      }
      if (character === '\u0004' || character === '\u001a') {
        this.cancel(new Error('Interactive input was closed.'));
        return;
      }
      if (this.ignoreNextLineFeed && character === '\n') {
        this.ignoreNextLineFeed = false;
        continue;
      }
      this.ignoreNextLineFeed = false;
      const question = this.pending;
      if (!question) continue;
      if (character === '\r' || character === '\n') {
        this.ignoreNextLineFeed = character === '\r';
        this.output.write('\r\n');
        this.pending = undefined;
        question.resolve(question.value);
      } else if (character === '\u007f' || character === '\b') {
        if (question.value.length > 0) {
          question.value = question.value.slice(0, -1);
          if (!question.hidden) this.output.write('\b \b');
        }
      } else if (character >= ' ') {
        question.value += character;
        if (!question.hidden) this.output.write(character);
      }
    }
  };

  private cancel(error: Error): void {
    this.failure = error;
    if (this.pending) {
      this.pending.reject(error);
      this.pending = undefined;
    }
  }
}
