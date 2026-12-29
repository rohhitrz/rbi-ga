export declare const GROUPS: string[];
export interface ValidationResult {
  errors: string[];
  warnings: string[];
}
export declare function validateTopic(t: unknown, fileName?: string): ValidationResult;
export interface Entry {
  file: string;
  data?: unknown;
  parseError?: string;
}
export declare function validateAll(entries: Entry[]): {
  results: (ValidationResult & { file: string; data: unknown })[];
  errorCount: number;
  warningCount: number;
  ok: boolean;
};
export declare const REPEAT_KINDS: string[];
export declare function validatePatterns(p: unknown, topicIds?: string[]): ValidationResult;
