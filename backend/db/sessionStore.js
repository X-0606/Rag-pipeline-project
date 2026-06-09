import session from "express-session";
import pool from "./db.js";

const SESSION_TABLE = "user_sessions";

export const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24;

export async function setupSessionStorage() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${SESSION_TABLE} (
      sid varchar PRIMARY KEY,
      sess jsonb NOT NULL,
      expires timestamptz NOT NULL
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS user_sessions_expires_idx
    ON ${SESSION_TABLE} (expires)
  `);

  await cleanupExpiredSessionData();
}

export async function cleanupExpiredSessionData() {
  await pool.query("DELETE FROM document_chunks WHERE expires_at <= now()");
  await pool.query(`DELETE FROM ${SESSION_TABLE} WHERE expires <= now()`);
}

export async function extendDocumentSession(sessionId) {
  await pool.query(
    `
      UPDATE document_chunks
      SET expires_at = now() + ($2::int * interval '1 millisecond')
      WHERE session_id = $1
    `,
    [sessionId, SESSION_MAX_AGE_MS]
  );
}

export async function hasActiveDocumentSession(sessionId) {
  const result = await pool.query(
    `
      SELECT EXISTS (
        SELECT 1
        FROM document_chunks
        WHERE session_id = $1 AND expires_at > now()
      ) AS has_document
    `,
    [sessionId]
  );

  return result.rows[0]?.has_document === true;
}

export class PgSessionStore extends session.Store {
  async get(sid, callback) {
    try {
      const result = await pool.query(
        `SELECT sess FROM ${SESSION_TABLE} WHERE sid = $1 AND expires > now()`,
        [sid]
      );

      callback(null, result.rows[0]?.sess ?? null);
    } catch (error) {
      callback(error);
    }
  }

  async set(sid, sess, callback) {
    try {
      const expires = sess.cookie?.expires
        ? new Date(sess.cookie.expires)
        : new Date(Date.now() + SESSION_MAX_AGE_MS);

      await pool.query(
        `
          INSERT INTO ${SESSION_TABLE} (sid, sess, expires)
          VALUES ($1, $2, $3)
          ON CONFLICT (sid)
          DO UPDATE SET sess = EXCLUDED.sess, expires = EXCLUDED.expires
        `,
        [sid, sess, expires]
      );

      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  async destroy(sid, callback) {
    try {
      await pool.query(`DELETE FROM ${SESSION_TABLE} WHERE sid = $1`, [sid]);
      await pool.query("DELETE FROM document_chunks WHERE session_id = $1", [sid]);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  async touch(sid, sess, callback) {
    try {
      const expires = sess.cookie?.expires
        ? new Date(sess.cookie.expires)
        : new Date(Date.now() + SESSION_MAX_AGE_MS);

      await pool.query(
        `UPDATE ${SESSION_TABLE} SET expires = $2 WHERE sid = $1`,
        [sid, expires]
      );

      callback(null);
    } catch (error) {
      callback(error);
    }
  }
}
