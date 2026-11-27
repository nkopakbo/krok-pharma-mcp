import type { Topic } from './types.js';
import { validateTopic } from './validate.js';
import { questions as q01 } from './topics/01.js';
import { questions as q02 } from './topics/02.js';
import { questions as q03 } from './topics/03.js';
import { questions as q04 } from './topics/04.js';
import { questions as q05 } from './topics/05.js';
import { questions as q06 } from './topics/06.js';
import { questions as q07 } from './topics/07.js';
import { questions as q08 } from './topics/08.js';
import { questions as q09 } from './topics/09.js';
import { questions as q10 } from './topics/10.js';
import { questions as q11 } from './topics/11.js';
import { questions as q12 } from './topics/12.js';
import { questions as q13 } from './topics/13.js';
import { questions as q14 } from './topics/14.js';
import { questions as q15 } from './topics/15.js';
import { questions as q16 } from './topics/16.js';
import { questions as q17 } from './topics/17.js';
import { questions as q18 } from './topics/18.js';
import { questions as q19 } from './topics/19.js';

export const TOPICS: readonly Topic[] = [
    { id: 1, title: 'Лікарські засоби для наркозу. Фармакологія антиконвульсантів та протипаркінсонічних лікарських засобів', questions: q01 },
    { id: 2, title: 'Опіатні та неопіатні анальгетики. Нейролептики, транквілізатори, гіпнотики, седативні лікарські засоби та нормотиміки', questions: q02 },
    { id: 3, title: 'Психотропні стимулятори. Антидепресанти, ноотропні лікарські засоби, адаптогени, психомоторні стимулятори', questions: q03 },
    { id: 4, title: 'Водорозчинні та жиророзчинні вітамінні препарати', questions: q04 },
    { id: 5, title: 'Гормональні препарати, їх синтетичні замінники та антагоністи', questions: q05 },
    { id: 6, title: 'Протизапальні, протиалергічні та імунотропні лікарські засоби', questions: q06 },
    { id: 7, title: 'Кардіотонічні лікарські засоби. Серцеві глікозиди. Протиаритмічні лікарські препарати', questions: q07 },
    { id: 8, title: 'Антигіпертензивні лікарські засоби. Сечогінні лікарські препарати', questions: q08 },
    { id: 9, title: 'Лікарські засоби, що використовуються для лікування хворих на ішемічну хворобу серця (антиангінальні лікарські засоби). Протиатеросклеротичні лікарські засоби. Гіполіпідемічні лікарські засоби. Ангіопротектори', questions: q09 },
    { id: 10, title: 'Лікарські засоби, що впливають на функцію органів дихання', questions: q10 },
    { id: 11, title: 'Лікарські засоби, що впливають на функцію органів травлення', questions: q11 },
    { id: 12, title: 'Лікарські засоби, що впливають на систему крові', questions: q12 },
    { id: 13, title: 'Антисептичні та дезінфікуючі лікарські засоби', questions: q13 },
    { id: 14, title: 'Антибіотики. Синтетичні протимікробні засоби. Фторхінолони. Протимікозні лікарські засоби', questions: q14 },
    { id: 15, title: 'Протитуберкульозні, противірусні, протиспірохетозні лікарські засоби', questions: q15 },
    { id: 16, title: 'Протипаразитарні та протипротозойні лікарські засоби. Протипухлинні лікарські засоби', questions: q16 },
    { id: 17, title: 'Препарати макро- і мікроелементів, ферментні та антиферментні препарати, плазмозамінники та препарати для парентерального живлення', questions: q17 },
    { id: 18, title: 'Лікарські засоби, що використовуються для лікування і профілактики захворювань твердих тканин зуба, пульпи та пародонту', questions: q18 },
    { id: 19, title: 'Принципи лікування гострих отруєнь. Принципи антидотної терапії. Антидотні лікарські засоби', questions: q19 }
];

export function topicById(id: number): Topic | undefined {
    return TOPICS.find(topic => topic.id === id);
}

export function catalogErrors(): string[] {
    return TOPICS.flatMap(validateTopic);
}
