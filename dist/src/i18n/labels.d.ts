export type Language = 'en' | 'zh' | 'zh-Hans';
export interface Labels {
    waiting: string;
    context: string;
    planComplete: string;
    plan: string;
    tools: string;
    run: string;
    done: string;
    err: string;
    more: string;
    noFields: string;
}
export declare function resolveLanguage(input?: string | null): Language;
export declare function getLabels(language?: string | null): Labels;
