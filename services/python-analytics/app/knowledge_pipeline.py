"""Assessment 05/06 AI Extension: Idempotent knowledge ingestion, chunking & RBAC-filtered retrieval."""

import hashlib
from typing import List, Optional
from pydantic import BaseModel


class KnowledgeDocument(BaseModel):
    id: str
    tenant_id: str
    allowed_roles: List[str]
    title: str
    content: str
    revoked: bool = False


class KnowledgeChunk(BaseModel):
    chunk_id: str
    doc_id: str
    tenant_id: str
    allowed_roles: List[str]
    title: str
    text: str


def chunk_document(doc: KnowledgeDocument, max_chars: int = 280) -> List[KnowledgeChunk]:
    clean = " ".join(doc.content.split())
    if not clean or doc.revoked:
        return []

    chunks: List[KnowledgeChunk] = []
    for idx in range(0, len(clean), max_chars):
        piece = clean[idx : idx + max_chars]
        digest = hashlib.sha256(f"{doc.id}:{idx}:{piece}".encode("utf-8")).hexdigest()[:12]
        chunks.append(
            KnowledgeChunk(
                chunk_id=f"{doc.id}-{digest}",
                doc_id=doc.id,
                tenant_id=doc.tenant_id,
                allowed_roles=doc.allowed_roles,
                title=doc.title,
                text=piece,
            )
        )
    return chunks


def retrieve_authorized_chunks(
    chunks: List[KnowledgeChunk],
    query: str,
    tenant_id: str,
    role: str,
    revoked_doc_ids: Optional[set] = None,
    top_k: int = 3,
) -> List[KnowledgeChunk]:
    revoked = revoked_doc_ids or set()
    terms = [t.lower() for t in query.split() if len(t) > 2]

    scoped = [
        c
        for c in chunks
        if c.tenant_id == tenant_id and role in c.allowed_roles and c.doc_id not in revoked
    ]

    def score(chunk: KnowledgeChunk) -> int:
        hay = f"{chunk.title} {chunk.text}".lower()
        return sum(1 for t in terms if t in hay)

    ranked = sorted(scoped, key=score, reverse=True)
    return [c for c in ranked if score(c) > 0][:top_k] or scoped[:top_k]
