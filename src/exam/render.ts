import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { LETTERS, type PaperFiles, type Topic } from './types.js';

const DISCLAIMER = [
    'Тренувальний комплект у форматі КРОК з фармакології.',
    'Це авторські навчальні завдання, а не офіційний банк іспиту КРОК.',
    'Вони не замінюють підручник, протокол і не є призначенням лікування.'
].join(' ');

function optionLines(topic: Topic, index: number): string {
    const question = topic.questions[index];
    if (!question) return '';
    return LETTERS.map(letter => `${letter}. ${question.options[letter]}`).join('\n');
}

export function renderQuestions(topic: Topic): string {
    const krok = topic.questions.slice(0, 10).map((question, index) => `### ${index + 1}. ${question.stem}\n\n${optionLines(topic, index)}`);
    const situational = topic.questions.slice(10).map((question, index) => `### ${index + 11}. ${question.stem}\n\n${optionLines(topic, index + 10)}`);
    return [
        `# Тестові завдання. Тема ${topic.id}`,
        '',
        topic.title,
        '',
        DISCLAIMER,
        '',
        '## Частина I. Тестові завдання формату КРОК',
        '',
        krok.join('\n\n'),
        '',
        '## Частина II. Ситуаційні задачі',
        '',
        situational.join('\n\n'),
        ''
    ].join('\n');
}

export function renderKeys(topic: Topic): string {
    const blocks = topic.questions.map((question, index) => {
        const wrong = LETTERS.filter(letter => letter !== question.correct)
            .map(letter => `- **${letter}. ${question.options[letter]}.** ${question.why[letter]}`)
            .join('\n');
        return [
            `### ${index + 1}. ${question.kind === 'krok' ? 'Тестове завдання' : 'Ситуаційна задача'}`,
            '',
            `**Правильна відповідь: ${question.correct}. ${question.options[question.correct]}.**`,
            '',
            `**Чому вона правильна.** ${question.why[question.correct]}`,
            '',
            '**Чому інші варіанти помилкові**',
            '',
            wrong
        ].join('\n');
    });
    return [
        `# Ключі та обґрунтування. Тема ${topic.id}`,
        '',
        topic.title,
        '',
        DISCLAIMER,
        '',
        'Для кожного завдання наведено правильну відповідь, коротке обґрунтування і причину, чому кожен інший варіант не підходить саме до цієї умови.',
        '',
        blocks.join('\n\n'),
        ''
    ].join('\n');
}

export async function writePaper(topic: Topic, directory: string): Promise<PaperFiles> {
    const folder = path.join(directory, `tema-${String(topic.id).padStart(2, '0')}`);
    await mkdir(folder, { recursive: true });
    const questionsPath = path.join(folder, 'zavdannya.md');
    const keysPath = path.join(folder, 'kluchi.md');
    await writeFile(questionsPath, renderQuestions(topic), 'utf8');
    await writeFile(keysPath, renderKeys(topic), 'utf8');
    return { topicId: topic.id, questionsPath, keysPath };
}
