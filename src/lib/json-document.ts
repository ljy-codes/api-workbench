import { jsonFolds, type JsonFold } from './json-folding';

export interface JsonDocument {
  validJson: boolean;
  formatted: string;
  value?: unknown;
  folds?: Map<number, JsonFold>;
  notice?: string;
}
export function prepareJsonDocument(raw: string): JsonDocument {
  try {
    const value: unknown = JSON.parse(raw);
    try {
      const formatted = JSON.stringify(value, null, 2);
      return { validJson: true, value, formatted, folds: jsonFolds(formatted) };
    }
    catch { return { validJson: false, formatted: raw, notice: 'JSON 嵌套过深，已保留原文。' }; }
  } catch { return { validJson: false, formatted: raw }; }
}
