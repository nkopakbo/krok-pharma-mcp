import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { catalogErrors, topicById, TOPICS } from './exam/catalog.js';
import { renderQuestions, writePaper } from './exam/render.js';
import type { MailGateway } from './exam/types.js';
import type { ExamSession } from './exam/session.js';

const INSTRUCTIONS = [
    'Це генератор тренувальних завдань із фармакології у форматі КРОК.',
    'Порядок жорсткий: спочатку list-topics, потім choose-topic з номером теми.',
    'Лише після choose-topic викликай generate-and-send.',
    'generate-and-send сам записує два markdown-файли і лише потім питає Gmail у терміналі, де запущено сервер.',
    'Не запитуй адресу, пароль і тему листа в чаті. Не вигадуй адресу. У інструментів немає поля для пошти.',
    'Якщо надсилання не вдалося, виклич send-tests: файли вже є, адресу знову введуть у терміналі.',
    'Завдання навчальні, це не офіційний банк КРОК і не призначення лікування.'
].join(' ');

const OUTPUT_DIR = path.resolve('output');

function text(message: string, isError = false) {
    return { content: [{ type: 'text' as const, text: message }], ...(isError ? { isError: true } : {}) };
}

async function deliver(session: ExamSession, gateway: MailGateway): Promise<{ ok: true } | { ok: false; message: string }> {
    const paper = session.paper;
    const topic = session.topic;
    if (!topic || !paper || paper.topicId !== topic.id) {
        return { ok: false, message: 'Немає готових файлів для обраної теми. Спочатку викличте generate-and-send.' };
    }
    let recipient = '';
    let appPassword = '';
    try {
        recipient = await gateway.askRecipient();
        appPassword = await gateway.askAppPassword();
        await gateway.send({
            to: recipient,
            appPassword,
            subject: `КРОК, фармакологія. Тема ${topic.id}`,
            text: [
                `Тренувальні завдання з фармакології. Тема ${topic.id}. ${topic.title}.`,
                '',
                'У вкладеннях два файли: zavdannya.md містить лише умови, kluchi.md містить правильні відповіді та коротке обґрунтування кожного варіанта.',
                'Це авторські навчальні завдання, не офіційний банк КРОК і не призначення лікування.'
            ].join('\n'),
            attachments: [
                { filename: `tema-${String(topic.id).padStart(2, '0')}-zavdannya.md`, path: paper.questionsPath },
                { filename: `tema-${String(topic.id).padStart(2, '0')}-kluchi.md`, path: paper.keysPath }
            ]
        });
        return { ok: true };
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Не вдалося надіслати лист';
        console.error(`krok-pharma: надсилання не вдалося (${message})`);
        return { ok: false, message: 'Файли збережено, але лист не надіслано. Подивіться повідомлення в терміналі сервера і викличте send-tests. Адресу в чат не пишіть.' };
    } finally {
        appPassword = '';
        recipient = '';
    }
}

let queue: Promise<unknown> = Promise.resolve();

function exclusive<T>(action: () => Promise<T>): Promise<T> {
    const run = queue.then(action, action);
    queue = run.then(
        () => undefined,
        () => undefined
    );
    return run;
}

export function createKrokServer(session: ExamSession, gateway: MailGateway): McpServer {
    const server = new McpServer(
        {
            name: 'krok-pharma',
            title: 'Генератор завдань КРОК',
            version: '2.0.0',
            description: 'Генерує 20 тренувальних завдань із фармакології і надсилає два markdown-файли на Gmail.'
        },
        { instructions: INSTRUCTIONS }
    );

    server.registerTool(
        'list-topics',
        {
            title: 'Список тем',
            description: 'Показати 19 тем фармакології. Викликай це перед вибором теми. Завдання не генерує.',
            annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
        },
        async () => {
            const lines = TOPICS.map(topic => `${topic.id}. ${topic.title}`);
            const selected = session.topic ? `\n\nЗараз обрано тему ${session.topic.id}.` : '\n\nТему ще не обрано.';
            return text(`${lines.join('\n')}${selected}`);
        }
    );

    server.registerTool(
        'choose-topic',
        {
            title: 'Обрати тему',
            description: 'Зберегти номер теми від 1 до 19. Завдання не створює і пошту не питає. Після цього виклич generate-and-send.',
            inputSchema: z.object({
                topicNumber: z.number().int().min(1).max(19).describe('Номер теми зі списку list-topics')
            }),
            annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
        },
        async ({ topicNumber }) => {
            const topic = topicById(topicNumber);
            if (!topic) return text('Такої теми немає. Викличте list-topics.', true);
            session.topic = topic;
            session.paper = null;
            return text(`Тему ${topic.id} збережено: ${topic.title}. Завдання ще не створені. Тепер викличте generate-and-send. Адресу електронної пошти в чаті не запитуйте.`);
        }
    );

    server.registerTool(
        'generate-and-send',
        {
            title: 'Згенерувати і надіслати',
            description: 'Лише після choose-topic: записує 20 завдань у два markdown-файли, потім питає Gmail у терміналі сервера. Поля для адреси немає. Не запитуй пошту в чаті.',
            annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true }
        },
        async () => {
            if (!session.topic) return text('Спочатку викличте choose-topic. Без номера теми завдання не генеруються.', true);
            const errors = catalogErrors().filter(error => error.startsWith(`тема ${session.topic?.id}`));
            if (errors.length > 0) return text(`Банк теми пошкоджений: ${errors.join('; ')}`, true);
            const topic = session.topic;
            return exclusive(async () => {
                session.paper = await writePaper(topic, OUTPUT_DIR);
                const questions = renderQuestions(topic);
                if (questions.includes('Правильна відповідь') || questions.includes('Чому вона правильна')) {
                    return text('Файл завдань випадково містить ключі. Надсилання зупинено.', true);
                }
                const sent = await deliver(session, gateway);
                const where = `Файли: ${session.paper?.questionsPath} і ${session.paper?.keysPath}.`;
                if (!sent.ok) return text(`${where} ${sent.message}`, true);
                return text(`Створено 20 завдань із теми ${topic.id}: 10 тестів КРОК і 10 ситуаційних задач. ${where} Лист надіслано на Gmail, який ввели в терміналі сервера.`);
            });
        }
    );

    server.registerTool(
        'send-tests',
        {
            title: 'Надіслати готові файли',
            description: 'Повторно питає Gmail у терміналі сервера і надсилає вже створені файли. Не генерує завдання наново і не приймає адресу з чату.',
            annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true }
        },
        async () => exclusive(async () => {
            const sent = await deliver(session, gateway);
            if (!sent.ok) return text(sent.message, true);
            return text('Готові файли надіслано на Gmail, який ввели в терміналі сервера.');
        })
    );

    server.registerResource(
        'topics',
        'krok://topics',
        {
            title: 'Теми фармакології',
            description: 'Нумерований список тем. Вибір теми роблять інструментом choose-topic.',
            mimeType: 'text/plain'
        },
        async uri => ({
            contents: [{
                uri: uri.href,
                mimeType: 'text/plain',
                text: TOPICS.map(topic => `${topic.id}. ${topic.title}`).join('\n')
            }]
        })
    );

    return server;
}
