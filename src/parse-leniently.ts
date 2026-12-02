import type { ZodType } from 'zod';

type JsonObject = Record<PropertyKey, unknown>;

/**
 * The contracts' response schemas are strict, so a key added by a newer backend would fail the parse (Decision 83).
 * Zod has no option to ignore unknown keys when parsing, so the keys it reports, at any depth, are dropped and the
 * response parsed again. Any other problem, like a missing key or a wrong type, still fails that second parse.
 */
export function safeParseLeniently<Output>(schema: ZodType<Output>, json: unknown) {
  const strictResult = schema.safeParse(json);
  if (strictResult.success) return strictResult;

  const jsonWithKnownKeys = structuredClone(json);
  for (const issue of strictResult.error.issues) {
    if (issue.code !== 'unrecognized_keys') continue;
    const objectWithUnknownKeys = valueAt(jsonWithKnownKeys, issue.path) as JsonObject;
    issue.keys.forEach((key) => delete objectWithUnknownKeys[key]);
  }

  return schema.safeParse(jsonWithKnownKeys);
}

export function parseLeniently<Output>(schema: ZodType<Output>, json: unknown): Output {
  const result = safeParseLeniently(schema, json);
  if (!result.success) throw result.error;

  return result.data;
}

function valueAt(json: unknown, path: PropertyKey[]) {
  return path.reduce((value, key) => (value as JsonObject)[key], json);
}
