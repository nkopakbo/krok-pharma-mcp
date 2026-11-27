import type { PaperFiles, Topic } from './types.js';

export type ExamSession = {
    topic: Topic | null;
    paper: PaperFiles | null;
};

export function createExamSession(): ExamSession {
    return { topic: null, paper: null };
}
