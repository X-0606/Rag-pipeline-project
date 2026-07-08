CREATE EXTENSION IF NOT EXISTS vector;

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar UNIQUE NOT NULL,
  username varchar,
  password_hash varchar NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. DOCUMENTS TABLE (The PDFs)
CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  filename varchar NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Index to quickly find all documents belonging to a specific user
CREATE INDEX IF NOT EXISTS documents_user_id_idx ON documents(user_id);

-- 3. DOCUMENT CHUNKS TABLE
-- we link text_chunk to document table
CREATE TABLE IF NOT EXISTS document_chunks (
  id bigserial PRIMARY KEY,
  document_id uuid REFERENCES documents(id) ON DELETE CASCADE NOT NULL,
  text_chunk text NOT NULL,
  embedding vector(384),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- HNSW index for fast approximate nearest-neighbor search
CREATE INDEX IF NOT EXISTS document_chunks_embedding_hnsw_idx
  ON document_chunks USING hnsw (embedding vector_cosine_ops);

-- Index to quickly grab or delete all chunks for a specific document
CREATE INDEX IF NOT EXISTS document_chunks_document_id_idx
  ON document_chunks (document_id);
