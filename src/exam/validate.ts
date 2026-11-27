import { LETTERS, type Topic } from './types.js';

export function validateTopic(topic: Topic): string[] {
    const errors: string[] = [];
    const { questions } = topic;
    if (questions.length !== 20) errors.push(`тема ${topic.id}: очікується 20 завдань, є ${questions.length}`);
    questions.forEach((question, index) => {
        const expected = index < 10 ? 'krok' : 'situational';
        if (question.kind !== expected) {
            errors.push(`тема ${topic.id}, завдання ${index + 1}: очікується ${expected}`);
        }
        if (question.stem.length < 40) errors.push(`тема ${topic.id}, завдання ${index + 1}: занадто коротка умова`);
        const texts = LETTERS.map(letter => question.options[letter]);
        if (texts.some(text => text.length === 0) || new Set(texts).size !== 5) {
            errors.push(`тема ${topic.id}, завдання ${index + 1}: варіанти A–E мають бути непорожні й різні`);
        }
        if (!LETTERS.includes(question.correct)) errors.push(`тема ${topic.id}, завдання ${index + 1}: немає правильної літери`);
        for (const letter of LETTERS) {
            if (question.why[letter].length < 12) {
                errors.push(`тема ${topic.id}, завдання ${index + 1}: коротке обґрунтування для ${letter}`);
            }
        }
    });
    const stems = new Set(questions.map(question => question.stem));
    if (stems.size !== questions.length) errors.push(`тема ${topic.id}: умови завдань повторюються`);
    return errors;
}
