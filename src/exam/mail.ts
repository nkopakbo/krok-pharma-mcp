import fs from 'node:fs';
import readline from 'node:readline';
import nodemailer from 'nodemailer';
import type { MailGateway, OutgoingMail } from './types.js';

const GMAIL = /^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/i;

export function isGmailAddress(value: string): boolean {
    return GMAIL.test(value.trim());
}

type PromptInput = NodeJS.ReadableStream & {
    isTTY?: boolean;
    setRawMode?(mode: boolean): PromptInput;
};

type Terminal = {
    input: PromptInput;
    output: NodeJS.WritableStream;
    close(): void;
};

function openTerminal(): Terminal {
    if (process.stdin.isTTY) {
        return { input: process.stdin as PromptInput, output: process.stderr, close() {} };
    }
    const inputFd = fs.openSync('/dev/tty', 'r');
    const outputFd = fs.openSync('/dev/tty', 'w');
    return {
        input: fs.createReadStream('/dev/tty', { fd: inputFd, autoClose: false }) as unknown as PromptInput,
        output: fs.createWriteStream('/dev/tty', { fd: outputFd, autoClose: false }),
        close() {
            try { fs.closeSync(inputFd); } catch { /* дескриптор уже закритий */ }
            try { fs.closeSync(outputFd); } catch { /* дескриптор уже закритий */ }
        }
    };
}

function askVisible(terminal: Terminal, prompt: string): Promise<string> {
    const rl = readline.createInterface({ input: terminal.input, output: terminal.output, terminal: true });
    return new Promise((resolve, reject) => {
        rl.question(prompt, answer => {
            rl.close();
            resolve(answer.trim());
        });
        rl.once('close', () => undefined);
        rl.once('error', reject);
    });
}

function askHidden(terminal: Terminal, prompt: string): Promise<string> {
    const { input, output } = terminal;
    output.write(prompt);
    const setRawMode = input.setRawMode?.bind(input);
    if (!input.isTTY || !setRawMode) return askVisible(terminal, '');
    readline.emitKeypressEvents(input);
    setRawMode(true);
    return new Promise((resolve, reject) => {
        let value = '';
        const onKey = (_char: string, key: readline.Key) => {
            if (key.ctrl && key.name === 'c') {
                cleanup();
                reject(new Error('Введення скасовано'));
                return;
            }
            if (key.name === 'return' || key.name === 'enter') {
                output.write('\n');
                cleanup();
                resolve(value.trim());
                return;
            }
            if (key.name === 'backspace') {
                value = value.slice(0, -1);
                return;
            }
            if (key.sequence && key.sequence.length === 1 && !key.ctrl && !key.meta) value += key.sequence;
        };
        const cleanup = () => {
            input.off('keypress', onKey);
            setRawMode(false);
        };
        input.on('keypress', onKey);
    });
}

export function createTerminalGateway(): MailGateway {
    return {
        async askRecipient() {
            const terminal = openTerminal();
            try {
                terminal.output.write(
                    [
                        '',
                        'Файли з завданнями і ключами вже записані.',
                        'Введіть Gmail тут, у терміналі сервера. У чат Cursor адресу писати не потрібно.',
                        ''
                    ].join('\n')
                );
                for (let attempt = 1; attempt <= 3; attempt += 1) {
                    const email = await askVisible(terminal, 'Gmail: ');
                    if (email.length === 0) throw new Error('Надсилання скасовано: адресу не введено');
                    if (isGmailAddress(email)) return email.toLowerCase();
                    terminal.output.write('Потрібна адреса @gmail.com або @googlemail.com.\n');
                }
                throw new Error('Надсилання скасовано: адреса не є Gmail');
            } finally {
                terminal.close();
            }
        },
        async askAppPassword() {
            const terminal = openTerminal();
            try {
                terminal.output.write(
                    [
                        'Лист піде через SMTP Gmail з цієї самої адреси на неї саму.',
                        'Звичайний пароль акаунта Gmail не приймає. Потрібен пароль додатка (16 символів).',
                        'Символи не відображаються і в чат не передаються.',
                        ''
                    ].join('\n')
                );
                const password = (await askHidden(terminal, 'Пароль додатка Gmail: ')).replace(/\s+/g, '');
                if (password.length === 0) throw new Error('Надсилання скасовано: пароль додатка не введено');
                return password;
            } finally {
                terminal.close();
            }
        },
        async send(message: OutgoingMail) {
            const transport = nodemailer.createTransport({
                host: 'smtp.gmail.com',
                port: 465,
                secure: true,
                auth: { user: message.to, pass: message.appPassword }
            });
            try {
                await transport.sendMail({
                    from: message.to,
                    to: message.to,
                    subject: message.subject,
                    text: message.text,
                    attachments: message.attachments.map(file => ({ filename: file.filename, path: file.path }))
                });
            } finally {
                transport.close();
            }
        }
    };
}
