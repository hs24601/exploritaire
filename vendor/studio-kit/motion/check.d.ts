export interface Findings {
    errors: string[];
    warnings: string[];
}
export declare function checkMotion(motion: unknown): Findings;
