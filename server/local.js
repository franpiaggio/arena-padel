// Optional in-memory adapter for the room relay, for local testing with Node 22.13+.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleRoom } from './room.js';

export function createRelay() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'));
  const db = {
    // Match D1's batched transaction semantics, including read-after-write.
    batch(statements) {
      sql.exec('BEGIN');
      try {
        const result = statements.map(stmt => stmt.all());
        sql.exec('COMMIT');
        return result;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
    prepare(query) {
      return {
        bind(...args) {
          const stmt = sql.prepare(query);
          return {
            run: () => ({ meta: stmt.run(...args) }),
            all: () => ({ results: stmt.all(...args) }),
          };
        },
      };
    },
  };
  return request => handleRoom(request, db);
}
