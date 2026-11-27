export const LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

export type Letter = (typeof LETTERS)[number];

export type QuestionKind = 'krok' | 'situational';

export type ExamQuestion = {
    kind: QuestionKind;
    stem: string;
    correct: Letter;
    options: Record<Letter, string>;
    why: Record<Letter, string>;
};

export type Topic = {
    id: number;
    title: string;
    questions: readonly ExamQuestion[];
};

export type PaperFiles = {
    topicId: number;
    questionsPath: string;
    keysPath: string;
};

export type OutgoingMail = {
    to: string;
    appPassword: string;
    subject: string;
    text: string;
    attachments: { filename: string; path: string }[];
};

export type MailGateway = {
    askRecipient(): Promise<string>;
    askAppPassword(): Promise<string>;
    send(message: OutgoingMail): Promise<void>;
};
