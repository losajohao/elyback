import { PassThrough } from 'node:stream';
import {
  TerminalPrompter,
  type InteractiveInput,
  type InteractiveOutput,
} from './terminal-prompter.js';

function createTerminal() {
  const input = new PassThrough() as PassThrough & {
    isTTY: boolean;
    setRawMode: (mode: boolean) => void;
  };
  input.isTTY = true;
  const rawModeCalls: boolean[] = [];
  input.setRawMode = (mode) => {
    rawModeCalls.push(mode);
  };
  const output = new PassThrough() as PassThrough & { isTTY: boolean };
  output.isTTY = true;
  let rendered = '';
  output.on('data', (chunk: Buffer) => {
    rendered += chunk.toString();
  });
  return {
    input: input as unknown as InteractiveInput,
    output: output as unknown as InteractiveOutput,
    rawModeCalls,
    type(value: string) {
      input.emit('data', Buffer.from(value));
    },
    closeInput() {
      input.emit('close');
    },
    rendered: () => rendered,
  };
}

describe('TerminalPrompter', () => {
  it('handles consecutive visible and hidden questions without echoing passwords', async () => {
    const terminal = createTerminal();
    const prompt = new TerminalPrompter(terminal.input, terminal.output);

    const email = prompt.ask('Email: ');
    terminal.type('ely@example.test\r\n');
    await expect(email).resolves.toBe('ely@example.test');

    const fullName = prompt.ask('Full name: ');
    terminal.type('ELY Admin\r\n');
    await expect(fullName).resolves.toBe('ELY Admin');

    const password = prompt.ask('Password: ', true);
    terminal.type('secret-password\r\n');
    await expect(password).resolves.toBe('secret-password');

    const confirmation = prompt.ask('Repeat password: ', true);
    terminal.type('secret-password\r\n');
    await expect(confirmation).resolves.toBe('secret-password');

    const target = prompt.ask('Type CREATE: ');
    terminal.type('CREATE\r\n');
    await expect(target).resolves.toBe('CREATE');
    prompt.close();

    expect(terminal.rendered()).not.toContain('secret-password');
    expect(terminal.rawModeCalls).toEqual([true, false]);
  });

  it('rejects Ctrl+C and restores the terminal', async () => {
    const terminal = createTerminal();
    const prompt = new TerminalPrompter(terminal.input, terminal.output);
    const answer = prompt.ask('Email: ');
    terminal.type('\u0003');

    await expect(answer).rejects.toThrow('Cancelled with Ctrl+C.');
    prompt.close();
    expect(terminal.rawModeCalls).toEqual([true, false]);
  });

  it('rejects input closure and restores the terminal', async () => {
    const terminal = createTerminal();
    const prompt = new TerminalPrompter(terminal.input, terminal.output);
    const answer = prompt.ask('Email: ');
    terminal.closeInput();

    await expect(answer).rejects.toThrow('Interactive input was closed.');
    prompt.close();
    expect(terminal.rawModeCalls).toEqual([true, false]);
  });
});
