/** Topics of the «طريقة الاستخدام» page (D-116), in the order it lists them. */
export const GUIDE_TOPICS = ['start', 'why', 'analytics', 'budgets', 'money', 'wealth', 'freedom', 'persona', 'principles', 'invest', 'plan', 'ask'] as const;
export type GuideTopic = (typeof GUIDE_TOPICS)[number];
