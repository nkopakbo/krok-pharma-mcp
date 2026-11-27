import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { catalogErrors, TOPICS } from './exam/catalog.js';
import { isGmailAddress } from './exam/mail.js';
import { createExamSession } from './exam/session.js';
import type { MailGateway, OutgoingMail } from './exam/types.js';
import { createKrokServer } from './server.js';

const directories: string[] = [];

after(async () => {
    await Promise.all(directories.splice(0).map(directory => rm(directory, { recursive: true, force: true })));
});

function gateway(log: string[]): MailGateway & { sent: OutgoingMail[] } {
    const sent: OutgoingMail[] = [];
    return {
        sent,
        async askRecipient() {
            log.push('ask-email');
            return 'student@gmail.com';
        },
        async askAppPassword() {
            log.push('ask-password');
            return 'app-password-value';
        },
        async send(message) {
            log.push('send');
            sent.push(message);
        }
    };
}

async function withClient(run: (client: Client, mail: ReturnType<typeof gateway>, log: string[]) => Promise<void>) {
    const log: string[] = [];
    const mail = gateway(log);
    const session = createExamSession();
    const handler = createMcpHandler(() => createKrokServer(session, mail));
    const transport = new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
        fetch: (url, init) => handler.fetch(new Request(url, init))
    });
    const client = new Client({ name: 'krok-test', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
    await client.connect(transport);
    try {
        await run(client, mail, log);
    } finally {
        await client.close();
        await handler.close();
    }
}

describe('банк тем', () => {
    it('містить 19 тем по 20 валідних завдань', () => {
        assert.equal(TOPICS.length, 19);
        assert.deepEqual(catalogErrors(), []);
    });

    it('приймає лише адресу Gmail', () => {
        assert.equal(isGmailAddress('student@gmail.com'), true);
        assert.equal(isGmailAddress('student@googlemail.com'), true);
        assert.equal(isGmailAddress('student@ukr.net'), false);
        assert.equal(isGmailAddress('not an email'), false);
    });
});

describe('порядок роботи', () => {
    it('не генерує завдання, доки тему не обрано', async () => {
        await withClient(async (client, mail) => {
            const early = await client.callTool({ name: 'generate-and-send', arguments: {} });
            assert.equal(early.isError, true);
            assert.equal(mail.sent.length, 0);

            const tools = await client.listTools();
            const generate = tools.tools.find(tool => tool.name === 'generate-and-send');
            assert.equal(JSON.stringify(generate?.inputSchema ?? {}).includes('email'), false);
            assert.equal(JSON.stringify(generate?.inputSchema ?? {}).includes('gmail'), false);
        });
    });

    it('після вибору теми пише два файли і лише тоді питає пошту', async () => {
        const previous = process.cwd();
        const directory = await mkdtemp(path.join(tmpdir(), 'krok-'));
        directories.push(directory);
        process.chdir(directory);
        try {
            await withClient(async (client, mail, log) => {
                const chosen = await client.callTool({ name: 'choose-topic', arguments: { topicNumber: 4 } });
                assert.equal(chosen.isError, undefined);
                assert.equal(log.length, 0);

                const result = await client.callTool({ name: 'generate-and-send', arguments: {} });
                assert.notEqual(result.isError, true);
                assert.equal(JSON.stringify(result).includes('student@gmail.com'), false);
                assert.deepEqual(log, ['ask-email', 'ask-password', 'send']);
                assert.equal(mail.sent.length, 1);
                assert.equal(mail.sent[0]?.to, 'student@gmail.com');
                assert.equal(mail.sent[0]?.attachments.length, 2);

                const questions = await readFile(mail.sent[0]!.attachments[0]!.path, 'utf8');
                const keys = await readFile(mail.sent[0]!.attachments[1]!.path, 'utf8');
                assert.match(questions, /Частина I\. Тестові завдання формату КРОК/);
                assert.match(questions, /Частина II\. Ситуаційні задачі/);
                assert.equal(questions.includes('Правильна відповідь'), false);
                assert.equal(questions.includes('Чому вона правильна'), false);
                assert.match(keys, /Правильна відповідь: /);
                assert.match(keys, /Чому вона правильна/);
                assert.match(keys, /Чому інші варіанти помилкові/);
                assert.equal((questions.match(/^### \d+\. /gm) ?? []).length, 20);
                assert.equal((keys.match(/^### \d+\. /gm) ?? []).length, 20);
            });
        } finally {
            process.chdir(previous);
        }
    });
});
