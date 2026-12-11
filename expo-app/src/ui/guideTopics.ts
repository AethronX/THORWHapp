import { Features } from '../domain/features';

/** Topics of the «طريقة الاستخدام» page (D-116), in the order it lists them. */
const ALL_TOPICS = ['start', 'why', 'analytics', 'budgets', 'money', 'wealth', 'invest', 'plan', 'ask'] as const;
export type GuideTopic = (typeof ALL_TOPICS)[number];
/** Hidden features list no guide topic (D-191). */
export const GUIDE_TOPICS: readonly GuideTopic[] = ALL_TOPICS.filter((t) => t !== 'invest' || Features.investing);
