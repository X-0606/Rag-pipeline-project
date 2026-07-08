import dotenv from 'dotenv';
import pgvector from 'pgvector';
import {Pool} from "pg";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env") });

// console.log(pgvector);

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// await pool.query(`
//   CREATE INDEX IF NOT EXISTS document_chunks_embedding_hnsw_idx
//   ON document_chunks USING hnsw (embedding vector_cosine_ops)
// `);

export default pool;
