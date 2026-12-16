-- Assessment 03 AI Extension: Tenant- & Role-Aware pgvector Retrieval Schema
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  allowed_roles user_role[] NOT NULL,
  source_ref TEXT NOT NULL,
  title TEXT NOT NULL,
  chunk_text TEXT NOT NULL,
  embedding_version TEXT NOT NULL DEFAULT 'gemini-embedding-2-v1',
  embedding vector(768),
  retention_until TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_document_chunks_scope
  ON document_chunks(tenant_id)
  WHERE revoked_at IS NULL;

CREATE INDEX idx_document_chunks_embedding
  ON document_chunks USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 50);
