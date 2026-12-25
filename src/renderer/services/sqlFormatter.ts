const KEYWORDS = [
  'SELECT',
  'FROM',
  'WHERE',
  'JOIN',
  'LEFT JOIN',
  'RIGHT JOIN',
  'INNER JOIN',
  'FULL OUTER JOIN',
  'CROSS JOIN',
  'ON',
  'AND',
  'OR',
  'GROUP BY',
  'ORDER BY',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'UNION',
  'UNION ALL',
  'INSERT INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE FROM',
  'RETURNING',
  'CREATE TABLE',
  'ALTER TABLE',
  'DROP TABLE',
  'CREATE INDEX',
  'WITH',
  'AS',
  'DISTINCT',
  'CASE',
  'WHEN',
  'THEN',
  'ELSE',
  'END',
  'IS NULL',
  'IS NOT NULL',
  'COALESCE',
  'COUNT',
  'SUM',
  'AVG',
  'MIN',
  'MAX',
  'DESC',
  'ASC',
  'IN',
  'ILIKE',
  'LIKE',
  'EXISTS',
];

export const SQL_KEYWORDS = KEYWORDS;

/**
 * Lightweight, reliable SQL formatter for Phase 1.
 * Uppercases major clauses and places them on readable lines.
 */
export function formatSql(raw: string): string {
  const comments: string[] = [];
  const stripped = raw
    .split('\n')
    .map((line) => {
      const idx = line.indexOf('--');
      if (idx >= 0) {
        comments.push(line.slice(idx).trim());
        return line.slice(0, idx);
      }
      return line;
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped) return raw;

  let formatted = stripped;
  const breakBefore = [
    'LEFT OUTER JOIN',
    'RIGHT OUTER JOIN',
    'FULL OUTER JOIN',
    'INNER JOIN',
    'LEFT JOIN',
    'RIGHT JOIN',
    'CROSS JOIN',
    'UNION ALL',
    'GROUP BY',
    'ORDER BY',
    'DELETE FROM',
    'INSERT INTO',
    'RETURNING',
    'HAVING',
    'OFFSET',
    'VALUES',
    'SELECT',
    'FROM',
    'WHERE',
    'JOIN',
    'LIMIT',
    'UNION',
    'SET',
  ];

  for (const clause of breakBefore) {
    const regex = new RegExp(`\\b${clause.replace(/\s+/g, '\\s+')}\\b`, 'gi');
    formatted = formatted.replace(regex, `\n${clause}`);
  }

  // Format SELECT column lists cleanly
  formatted = formatted
    .replace(/^\n+/, '')
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (/^SELECT\b/i.test(trimmed)) {
        const rest = trimmed.slice(6).trim();
        const cols = splitTopLevelCommas(rest);
        if (cols.length > 1) {
          return `SELECT ${cols[0]},\n${cols
            .slice(1)
            .map((c) => `       ${c}`)
            .join(',\n')}`;
        }
      }
      return trimmed.replace(/\b(and|or|on|as|in|desc|asc)\b/gi, (m) => m.toUpperCase());
    })
    .join('\n');

  if (comments.length > 0) {
    return `${comments.join('\n')}\n\n${formatted}${formatted.endsWith(';') ? '' : ';'}`;
  }

  return `${formatted}${formatted.endsWith(';') ? '' : ';'}`;
}

function splitTopLevelCommas(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}
