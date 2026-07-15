const REDACTED = '[REDACTED]';
const TRUNCATED = '[TRUNCATED]';
const MAX_DEPTH = 8;

/**
 * Deep-copies a payload, replacing values whose key matches `fields`
 * (case-insensitive) with a placeholder. Never throws — returns a
 * best-effort copy for anything it can't walk (circular refs, etc.).
 */
export function redactFields(value: unknown, fields: string[], depth = 0): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return TRUNCATED;

  try {
    if (Array.isArray(value)) {
      return value.map((item) => redactFields(item, fields, depth + 1));
    }
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = fields.includes(key.toLowerCase()) ? REDACTED : redactFields(val, fields, depth + 1);
    }
    return out;
  } catch {
    return TRUNCATED;
  }
}

/**
 * Caps a captured body at `maxBytes` of serialized JSON. Oversized or
 * unserializable payloads are replaced with a marker, never stored raw.
 */
export function capBody(value: unknown, maxBytes: number): unknown {
  if (value === undefined || value === null) return value;
  try {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    if (serialized === undefined) return undefined;
    if (Buffer.byteLength(serialized, 'utf8') <= maxBytes) return value;
    return { [TRUNCATED]: true, preview: serialized.slice(0, maxBytes) };
  } catch {
    return TRUNCATED;
  }
}
