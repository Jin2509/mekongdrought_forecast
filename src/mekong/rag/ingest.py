"""Làm sạch, chia đoạn và dựng chỉ mục TF-IDF cho kho tài liệu.

Chạy:  python -m mekong.rag.ingest
Đầu vào: data/knowledge/manifest.csv, data/knowledge/raw/*.pdf (hoặc .txt cùng tên, trang ngăn bằng \\f)
Đầu ra:  data/knowledge/index/chunks.jsonl, tfidf.npz, tfidf.joblib, needs_ocr.csv
"""
import json
import re
import unicodedata
from collections import Counter

import pandas as pd
from joblib import dump
from scipy.sparse import save_npz
from sklearn.feature_extraction.text import TfidfVectorizer

from mekong.config import get_path, load_config

HEADING = re.compile(r"^\s*(Chương\s+\w+|Điều\s+\d+|Mục\s+\d+|[IVX]+\.\s|\d+\.\s|[a-z]\)\s)", re.IGNORECASE)


def pdf_pages(source):
    """Chữ theo từng trang của PDF (đường dẫn hoặc bytes). pypdf lỗi với một số file (xref hỏng), khi đó dùng pdfminer."""
    import io
    from pypdf import PdfReader
    data = source if isinstance(source, bytes) else open(source, "rb").read()
    try:
        return [p.extract_text() or "" for p in PdfReader(io.BytesIO(data)).pages]
    except Exception:
        from pdfminer.high_level import extract_text
        return extract_text(io.BytesIO(data)).split("\f")[:-1] or [""]


def read_pages(path):
    txt = path.with_suffix(".txt")
    if txt.exists():
        return txt.read_text(encoding="utf-8").split("\f")
    return pdf_pages(path)


def clean_pages(pages):
    """NFC, bỏ dòng lặp ở quá nửa số trang (đầu/chân trang), bỏ số trang, nối từ gạch nối."""
    pages = [unicodedata.normalize("NFC", p) for p in pages]
    lines = [[ln.strip() for ln in p.splitlines() if ln.strip()] for p in pages]
    freq = Counter(ln for page in lines for ln in set(page))
    limit = max(2, len(pages) / 2)
    out = []
    for page in lines:
        kept = [ln for ln in page if freq[ln] <= limit and not re.fullmatch(r"\d{1,4}", ln)]
        out.append(re.sub(r"-\n(?=\w)", "", "\n".join(kept)))
    return out


def blocks(pages):
    """Cắt tại tiêu đề; mỗi khối là (trang bắt đầu, tiêu đề cha, nội dung)."""
    out, page_no, heading, cur = [], 1, "", []
    for page_no, page in enumerate(pages, 1):
        for line in page.splitlines():
            if HEADING.match(line) and cur:
                out.append((start, heading, " ".join(cur)))
                cur = []
            if HEADING.match(line):
                heading = line[:120]
            if not cur:
                start = page_no
            cur.append(line)
    if cur:
        out.append((start, heading, " ".join(cur)))
    return out


def chunk(pages, size=350, max_size=500, overlap=60):
    chunks, buf, buf_page, buf_head = [], [], 1, ""

    def flush():
        nonlocal buf
        if buf:
            chunks.append(dict(page=buf_page, heading=buf_head, text=" ".join(buf)))
        buf = []

    for page, heading, text in blocks(pages):
        words = text.split()
        if len(words) > max_size:                         # khối quá dài: cửa sổ trượt
            flush()
            chunks += [dict(page=page, heading=heading, text=" ".join(words[i:i + size]))
                       for i in range(0, max(len(words) - overlap, 1), size - overlap)]
            continue
        if buf and len(buf) + len(words) > size:
            flush()
        if not buf:
            buf_page, buf_head = page, heading
        buf += words
    flush()
    return chunks


def make_vectorizer():
    return TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, token_pattern=r"(?u)\b\w+\b")


def build_index(cfg):
    knowledge = get_path(cfg, "knowledge")
    raw, index = knowledge / "raw", knowledge / "index"
    index.mkdir(parents=True, exist_ok=True)
    manifest = pd.read_csv(knowledge / "manifest.csv", dtype=str).fillna("")
    records, ocr = [], []
    for doc in manifest.to_dict("records"):
        pages = read_pages(raw / doc["file"])
        if sum(len(p.strip()) < 50 for p in pages) > len(pages) / 2:
            ocr.append(doc["doc_id"])
            continue
        for c in chunk(clean_pages(pages), cfg["rag"]["chunk_words"], cfg["rag"]["chunk_max_words"], cfg["rag"]["overlap_words"]):
            records.append(dict(c, doc_id=doc["doc_id"], title=doc["title"], provinces=doc["provinces"], topics=doc["topics"],
                                effective_date=doc.get("effective_date", ""), status=doc.get("status", "active"),
                                url=doc["url"], file=doc["file"]))
    texts = [f"{r['title']}. {r['heading']}. {r['text']}" for r in records]
    vectorizer = make_vectorizer().fit(texts)
    X = vectorizer.transform(texts)
    keep = [i for i in range(len(records))
            if i == 0 or records[i]["doc_id"] != records[i - 1]["doc_id"] or (X[i] @ X[i - 1].T).toarray()[0, 0] <= 0.95]
    with open(index / "chunks.jsonl", "w", encoding="utf-8") as f:
        for i in keep:
            f.write(json.dumps(records[i], ensure_ascii=False) + "\n")
    save_npz(index / "tfidf.npz", X[keep])
    dump(vectorizer, index / "tfidf.joblib")
    pd.DataFrame(dict(doc_id=ocr)).to_csv(index / "needs_ocr.csv", index=False)
    return len(keep), ocr


if __name__ == "__main__":
    print(build_index(load_config()))
