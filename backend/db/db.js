import dotenv from 'dotenv';
import pgvector from 'pgvector';
import {Pool} from "pg";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env") });

console.log(pgvector);

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});


await pool.query(`
  ALTER TABLE document_chunks
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT now() + interval '1 day'
`);

await pool.query(`
  CREATE INDEX IF NOT EXISTS document_chunks_embedding_hnsw_idx
  ON document_chunks USING hnsw (embedding vector_cosine_ops)
`);

await pool.query(`
  CREATE INDEX IF NOT EXISTS document_chunks_session_expires_idx
  ON document_chunks (session_id, expires_at)
`);

export default pool;
