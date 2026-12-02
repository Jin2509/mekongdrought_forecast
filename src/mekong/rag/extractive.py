"""Trả lời /chat không cần LLM: ghép fact đã duyệt và câu nguyên văn trong kho tài liệu, kèm nguồn và số trang.

Không sinh chữ mới nên không bịa được; đổi lại câu trả lời là danh sách trích dẫn, không phải đoạn văn liền mạch.
Câu được xếp theo cosine với câu hỏi trên toàn bộ câu của kho (không chỉ top-k đoạn), có chuẩn hóa ngày tháng và
bỏ câu trùng gần nguyên văn giữa các bản tin lặp lại.
"""
import re

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

NO_DOC = "Chưa có khuyến cáo chính thức trong kho tài liệu cho câu hỏi này."
SPLIT = re.compile(r"(?<=[.;!?])\s+|\s+(?=-\s)")
DATE = re.compile(r"(\d{1,2})[/-](\d{1,2})[/-](20\d\d)")
MIN_SENTENCE, MAX_SENTENCE = 25, 700
DATE_BONUS = 0.5              # bản tin đúng ngày người dùng hỏi được cộng điểm để không lẫn với bản tin khác
DUPLICATE_JACCARD = 0.6
OUT_OF_PROVINCE_MARGIN = 0.1
FACT_RESCUE_FACTOR = 2.0       # fact khớp mạnh mới cứu được câu hỏi mà đoạn truy hồi yếu


def normalize(text):
    """Bỏ số 0 đứng đầu trong ngày tháng (20/03/2026 và 20/3/2026 cùng là một) để TF-IDF khớp được."""
    return re.sub(r"\b0(\d)\b", r"\1", text.replace("/", " / "))


def date_key(text):
    m = DATE.search(text or "")
    return (int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None


def jaccard(a, b):
    left, right = set(a.lower().split()), set(b.lower().split())
    return len(left & right) / max(1, len(left | right))


class SentenceIndex:
    """Chỉ mục câu dựng một lần cho mỗi Retriever; mỗi câu mang chỉ số đoạn gốc để lấy tiêu đề, trang, url."""

    def __init__(self, retriever):
        self.chunks = retriever.chunks
        self.owner, self.body, self.texts = [], [], []
        for ci, chunk in enumerate(self.chunks):
            for s in SPLIT.split(chunk["text"]):
                s = s.strip(" -–•")
                if MIN_SENTENCE <= len(s) <= MAX_SENTENCE:
                    self.owner.append(ci)
                    self.body.append(s)
                    self.texts.append(normalize(f"{chunk['title']}. {s}"))
        self.vectorizer = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, token_pattern=r"(?u)\b\w+\b")
        self.matrix = self.vectorizer.fit_transform(self.texts)
        self.owner_date = [date_key(self.chunks[ci]["title"]) for ci in self.owner]

    def rank(self, question, allowed):
        scores = (self.matrix @ self.vectorizer.transform([normalize(question)]).T).toarray().ravel()
        scores = np.where(np.array([allowed[ci] for ci in self.owner]), scores, -1.0)
        wanted = date_key(question)
        if wanted:
            scores += np.array([DATE_BONUS if d == wanted else 0.0 for d in self.owner_date])
        return scores


def _index(retriever):
    if getattr(retriever, "sentence_index", None) is None:
        retriever.sentence_index = SentenceIndex(retriever)
    return retriever.sentence_index


def _fact_items(question, station, retriever, facts, cfg, found):
    """Fact đã duyệt: điểm = cosine(câu hỏi, fact) + cosine cao nhất của văn bản chứa fact trong top-k.

    Fact cùng tỉnh hoặc DBSCL đạt rag.min_score; fact ngoài tỉnh phải đạt thêm OUT_OF_PROVINCE_MARGIN, vì ranh mặn trên
    sông chính là vấn đề vùng và một bản tin của tỉnh khác vẫn có thể trả lời đúng.
    """
    if not facts:
        return []
    doc_score = {}
    for hit in found["hits"]:
        doc_score[hit["doc_id"]] = max(doc_score.get(hit["doc_id"], 0.0), hit["cosine"])
    rows = list(facts.values())
    texts = [f"{f['statement']} {f['quote']}" for f in rows]
    scores = (retriever.vectorizer.transform(texts) @ retriever.vectorizer.transform([question]).T).toarray().ravel()
    items = []
    for f, score in zip(rows, scores):
        if score <= 0:
            continue
        score += doc_score.get(f["doc_id"], 0.0)
        local = not station or {station, "DBSCL"} & set(f.get("provinces", "DBSCL").split("|"))
        threshold = cfg["rag"]["min_score"] + (0 if local else OUT_OF_PROVINCE_MARGIN)
        if score >= threshold:
            items.append((1, score, f["statement"], f"{f['title']} (tr. {f['page']})", f["url"], f["quote"]))
    return items


def answer(question, station, retriever, facts, cfg):
    """Trả dict(status, answer, sources, top_score); status: ok | no_document.

    Từ chối dùng top_score của truy hồi theo đoạn với rag.min_score, cùng ngưỡng với chế độ llm.
    """
    opt = cfg["rag"]
    found = retriever.search(question, station)
    items = _fact_items(question, station, retriever, facts, cfg, found) if found["hits"] else []
    if found["top_score"] < opt["min_score"]:
        # đoạn truy hồi yếu thì chỉ fact khớp mạnh (điểm >= 2 lần ngưỡng) mới được trả lời
        items = [i for i in items if i[1] >= FACT_RESCUE_FACTOR * opt["min_score"]]
    if not items and (not found["hits"] or found["top_score"] < opt["min_score"]):
        return dict(status="no_document", answer=NO_DOC, sources=[], top_score=found["top_score"])
    index = _index(retriever)
    allowed, _ = retriever._allowed(station)
    scores = index.rank(question, allowed)
    for i in np.argsort(-scores):
        if scores[i] <= 0:
            break
        chunk = index.chunks[index.owner[i]]
        items.append((0, float(scores[i]), index.body[i], f"{chunk['title']} (tr. {chunk['page']})",
                      chunk["url"] or chunk["file"], index.body[i]))
    items.sort(key=lambda x: (-x[0], -x[1]))
    picked = []
    for _, _, text, title, url, quote in items:
        if any(jaccard(text, p[0]) > DUPLICATE_JACCARD for p in picked):
            continue
        picked.append((text, title, url, quote))
        if len(picked) == opt.get("max_sentences", 3):
            break
    if not picked:
        return dict(status="no_document", answer=NO_DOC, sources=[], top_score=found["top_score"])
    text = "\n".join(f"- {t} ({title})" for t, title, _, _ in picked)
    sources, seen_titles = [], set()
    for _, title, url, quote in picked:
        if title in seen_titles:          # một tài liệu chỉ liệt kê một lần, dù nhiều câu được trích từ đó
            continue
        seen_titles.add(title)
        sources.append(dict(title=title, source=url, note=quote[:200]))
    return dict(status="ok", answer=text, sources=sources, top_score=found["top_score"])
