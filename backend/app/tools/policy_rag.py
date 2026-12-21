from __future__ import annotations

import hashlib
import io
import math
import re
from functools import lru_cache
from dataclasses import dataclass
from typing import Any

from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader

from app.core.config import get_settings
from app.db.repositories import fetch_policy_chunks, insert_policy_chunks, insert_policy_document


@dataclass(slots=True)
class PolicyChunk:
    chunk_id: str
    text: str
    metadata: dict[str, Any]


class LocalHashEmbeddings:
    """Deterministic fallback embeddings for local development."""

    def __init__(self, dimension: int = 1536) -> None:
        self.dimension = dimension

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._embed(text) for text in texts]

    def embed_query(self, text: str) -> list[float]:
        return self._embed(text)

    def _embed(self, text: str) -> list[float]:
        vector = [0.0] * self.dimension
        normalized = text.lower().strip()
        if not normalized:
            return vector

        tokens = normalized.split()
        for token in tokens:
            digest = hashlib.sha256(token.encode("utf-8")).digest()
            for offset in range(0, 32, 4):
                idx = int.from_bytes(digest[offset : offset + 4], "big") % self.dimension
                vector[idx] += 1.0

        norm = math.sqrt(sum(value * value for value in vector))
        if norm:
            return [value / norm for value in vector]
        return vector


def extract_pdf_text(pdf_bytes: bytes) -> list[dict[str, Any]]:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages: list[dict[str, Any]] = []
    for page_number, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        if text.strip():
            pages.append({"page_number": page_number, "text": text})
    if not pages:
        raise ValueError("The uploaded PDF did not contain extractable text.")
    return pages


def split_policy_text(
    pages: list[dict[str, Any]],
    *,
    chunk_size: int,
    chunk_overlap: int,
) -> list[PolicyChunk]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    chunks: list[PolicyChunk] = []
    for page in pages:
        page_number = int(page["page_number"])
        page_text = str(page["text"])
        for chunk_index, chunk_text in enumerate(splitter.split_text(page_text)):
            chunk_id = f"page-{page_number}-chunk-{chunk_index}"
            chunks.append(
                PolicyChunk(
                    chunk_id=chunk_id,
                    text=chunk_text,
                    metadata={
                        "page_number": page_number,
                        "chunk_index": chunk_index,
                    },
                )
            )
    return chunks


@lru_cache
def get_embeddings() -> LocalHashEmbeddings | Any:
    settings = get_settings()
    if settings.embedding_model == "local-hash":
        return LocalHashEmbeddings(dimension=settings.pinecone_index_dimension)

    try:
        from langchain_huggingface import HuggingFaceEmbeddings
    except Exception:
        try:
            from langchain_community.embeddings import HuggingFaceEmbeddings
        except Exception:
            return LocalHashEmbeddings(dimension=settings.pinecone_index_dimension)

    return HuggingFaceEmbeddings(
        model_name=settings.embedding_model,
        encode_kwargs={"normalize_embeddings": True},
    )


@lru_cache
def _pinecone_client() -> Any:
    settings = get_settings()
    if not settings.pinecone_api_key:
        raise RuntimeError("PINECONE_API_KEY is not configured.")
    try:
        from pinecone import Pinecone, ServerlessSpec
    except Exception as exc:  # pragma: no cover - import guard
        raise RuntimeError("The pinecone package is required for policy ingestion.") from exc

    pc = Pinecone(api_key=settings.pinecone_api_key)
    index_name = settings.pinecone_index_name

    if settings.pinecone_auto_create:
        try:
            pc.create_index(
                name=index_name,
                dimension=settings.pinecone_index_dimension,
                metric=settings.pinecone_metric,
                spec=ServerlessSpec(cloud=settings.pinecone_cloud, region=settings.pinecone_region),
            )
        except Exception as exc:
            if "already exists" not in str(exc).lower():
                raise

    return pc.Index(index_name)


def _namespace_for_company(company_id: str) -> str:
    settings = get_settings()
    return f"{settings.pinecone_namespace_prefix}-{company_id}"


def _value(obj: Any, key: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def ingest_policy_pdf(
    *,
    pdf_bytes: bytes,
    filename: str,
    company_id: str,
    department: str,
    source_name: str,
) -> dict[str, Any]:
    settings = get_settings()
    pages = extract_pdf_text(pdf_bytes)
    chunks = split_policy_text(
        pages,
        chunk_size=settings.policy_chunk_size,
        chunk_overlap=settings.policy_chunk_overlap,
    )

    namespace = _namespace_for_company(company_id)
    chunks_upserted = 0

    if settings.pinecone_api_key:
        embeddings = get_embeddings()
        index = _pinecone_client()
        vector_payloads: list[dict[str, Any]] = []
        texts = [chunk.text for chunk in chunks]
        embedded_vectors = embeddings.embed_documents(texts)

        for chunk, vector in zip(chunks, embedded_vectors, strict=True):
            metadata = {
                "company_id": company_id,
                "department": department,
                "source_name": source_name,
                "filename": filename,
                "page_number": chunk.metadata["page_number"],
                "chunk_index": chunk.metadata["chunk_index"],
                "text": chunk.text,
            }
            vector_payloads.append({"id": f"{company_id}:{chunk.chunk_id}", "values": vector, "metadata": metadata})

        if vector_payloads:
            index.upsert(vectors=vector_payloads, namespace=namespace)
            chunks_upserted = len(vector_payloads)
    else:
        chunks_upserted = len(chunks)

    insert_policy_chunks(
        company_id=company_id,
        department=department,
        source_name=source_name,
        filename=filename,
        chunks=[
            {
                "page_number": chunk.metadata["page_number"],
                "chunk_index": chunk.metadata["chunk_index"],
                "chunk_text": chunk.text,
                "metadata": {
                    "company_id": company_id,
                    "department": department,
                    "source_name": source_name,
                    "filename": filename,
                    "page_number": chunk.metadata["page_number"],
                    "chunk_index": chunk.metadata["chunk_index"],
                },
            }
            for chunk in chunks
        ],
    )

    insert_policy_document(
        company_id=company_id,
        department=department,
        source_name=source_name,
        filename=filename,
        chunk_count=len(chunks),
        metadata={"namespace": namespace, "page_count": len(pages)},
    )

    return {
        "namespace": namespace,
        "chunks_upserted": chunks_upserted,
        "page_count": len(pages),
    }


def _tokenize(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def _local_policy_search(
    *,
    company_id: str,
    department: str,
    query: str,
    top_k: int,
) -> list[dict[str, Any]]:
    chunks = fetch_policy_chunks(company_id, department, limit=200)
    query_tokens = _tokenize(query)
    if not query_tokens:
        return []

    scored: list[dict[str, Any]] = []
    for chunk in chunks:
        text = str(chunk.get("chunk_text") or "")
        chunk_tokens = _tokenize(text)
        overlap = len(query_tokens & chunk_tokens)
        if not overlap:
            continue
        score = overlap / len(query_tokens)
        scored.append(
            {
                "id": chunk.get("id"),
                "score": score,
                "metadata": {
                    "company_id": company_id,
                    "department": department,
                    "source_name": chunk.get("source_name"),
                    "filename": chunk.get("filename"),
                    "page_number": chunk.get("page_number"),
                    "chunk_index": chunk.get("chunk_index"),
                },
                "text": text,
            }
        )

    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored[:top_k]


def search_policy_context(
    *,
    company_id: str,
    department: str,
    query: str,
    top_k: int = 5,
) -> list[dict[str, Any]]:
    settings = get_settings()
    if not settings.pinecone_api_key:
        return _local_policy_search(
            company_id=company_id,
            department=department,
            query=query,
            top_k=top_k,
        )

    try:
        index = _pinecone_client()
        embeddings = get_embeddings()
        namespace = _namespace_for_company(company_id)
        query_vector = embeddings.embed_query(query)

        response = index.query(
            vector=query_vector,
            top_k=top_k,
            namespace=namespace,
            include_metadata=True,
        )
    except Exception:
        return _local_policy_search(
            company_id=company_id,
            department=department,
            query=query,
            top_k=top_k,
        )

    matches = _value(response, "matches", []) or []
    results: list[dict[str, Any]] = []
    for match in matches:
        metadata = _value(match, "metadata", {}) or {}
        match_department = str(metadata.get("department", ""))
        if match_department and match_department != department:
            continue
        results.append(
            {
                "id": _value(match, "id"),
                "score": _value(match, "score"),
                "metadata": metadata,
                "text": metadata.get("text", ""),
            }
        )
    return results
