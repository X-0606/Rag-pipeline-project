import pgvector from 'pgvector';
import {Pool} from "pg";

console.log(pgvector);

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});


await pool.query('CREATE INDEX ON document_chunks USING hnsw (embedding vector_cosine_ops)');

export default pool;



