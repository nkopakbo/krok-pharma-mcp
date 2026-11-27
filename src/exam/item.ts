import { LETTERS, type ExamQuestion, type Letter, type QuestionKind } from './types.js';

export function q(
    kind: QuestionKind,
    stem: string,
    correct: Letter,
    options: Record<Letter, readonly [string, string]>
): ExamQuestion {
    const built = {
        kind,
        stem: stem.trim(),
        correct,
        options: {} as Record<Letter, string>,
        why: {} as Record<Letter, string>
    };
    for (const letter of LETTERS) {
        const pair = options[letter];
        built.options[letter] = pair[0].trim();
        built.why[letter] = pair[1].trim();
    }
    return built;
}
