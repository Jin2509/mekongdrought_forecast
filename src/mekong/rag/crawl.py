"""Thu thập tài liệu cho kho tri thức RAG. Crawler chỉ tạo danh sách ứng viên; con người duyệt rồi mới nạp vào manifest.

Chạy:  python -m mekong.rag.crawl               tải theo data/knowledge/sources.yaml, ghi candidates.csv
       python -m mekong.rag.crawl --only kttv   chỉ chạy một nguồn
       python -m mekong.rag.crawl --promote     chép các dòng approve=1 sang manifest.csv
Đầu ra: data/knowledge/raw/<doc_id>.pdf hoặc .txt, data/knowledge/candidates.csv, data/knowledge/crawl_errors.csv
"""
import argparse
import hashlib
import io
import re
import time
import unicodedata
from urllib.parse import urldefrag, urljoin, urlparse
from urllib.robotparser import RobotFileParser

import pandas as pd
import yaml
from bs4 import BeautifulSoup

from mekong.config import get_path, load_config
from mekong.ingestion.http import make_session

DELAY, MAX_BYTES, MIN_CHARS, MIN_KEYWORDS = 3.0, 30_000_000, 400, 2
KEYWORDS = ["xâm nhập mặn", "hạn mặn", "hạn hán", "độ mặn", "nước ngọt", "thiếu nước", "lịch thời vụ", "xuống giống", "né mặn", "trữ nước",
            "ngưỡng mặn", "cống", "tưới", "gió chướng", "sầu riêng", "cây ăn trái", "nuôi tôm", "salinity", "saline", "drought"]
PROVINCES = {"Long An": "LA", "Tiền Giang": "TG", "Bến Tre": "BT", "Trà Vinh": "TV", "Vĩnh Long": "VL", "Đồng Tháp": "DT", "An Giang": "AG", "Kiên Giang": "KG",
             "Cần Thơ": "CT", "Hậu Giang": "HG", "Sóc Trăng": "ST", "Bạc Liêu": "BL", "Cà Mau": "CM"}
REGION = ["đồng bằng sông cửu long", "đbscl", "mekong delta", "nam bộ"]
TOPICS = {"man": ["xâm nhập mặn", "độ mặn", "salinity"], "han": ["hạn hán", "thiếu nước", "drought"], "thoi_vu": ["lịch thời vụ", "xuống giống"],
          "lua": ["lúa"], "cay_an_trai": ["sầu riêng", "cây ăn trái", "bưởi"], "dua": ["cây dừa", "vườn dừa"], "tom": ["nuôi tôm", "tôm nước lợ"], "sinh_hoat": ["nước sinh hoạt"]}
BASE_COLS = ["doc_id", "title", "issuer", "year", "doc_type", "provinces", "topics", "language", "file", "url", "effective_date", "status"]
CAND_COLS = BASE_COLS + ["source", "trust", "keywords", "n_pages", "n_chars", "needs_ocr", "sha256", "approve", "reviewer_note"]
CONTENT_BLOCK = re.compile(r"bodytext|bodyhtml|content|detail|article", re.I)
SKIP_EXT = re.compile(r"\.(jpe?g|png|gif|svg|webp|zip|rar|docx?|xlsx?|pptx?|mp[34]|css|js)(\?|$)", re.I)


def norm(text):
    return unicodedata.normalize("NFC", text or "")


def keywords_in(text):
    low = norm(text).lower()
    return [k for k in KEYWORDS if k in low]


def infer_provinces(text):
    """Mã tỉnh theo tên xuất hiện đủ nhiều; nói về cả vùng hoặc nhiều tỉnh thì trả DBSCL; không rõ thì để trống cho người duyệt."""
    t = norm(text)
    hits = [code for name, code in PROVINCES.items() if t.count(name) >= 2]
    if any(r in t.lower() for r in REGION) or len(hits) > 3:
        return "DBSCL"
    return "|".join(hits)


def infer_topics(text):
    low = norm(text).lower()
    return "|".join(k for k, words in TOPICS.items() if any(w in low for w in words))


def infer_year(*texts):
    for t in texts:
        years = [int(y) for y in re.findall(r"(?<!\d)(20[0-3]\d)(?!\d)", t or "")]
        if years:
            return str(max(y for y in years))
    return ""


class Polite:
    """Mọi lần tải đi qua đây: kiểm tra robots.txt, giãn cách theo host, giới hạn dung lượng."""
    def __init__(self, session=None):
        self.s = session or make_session("education use")
        self.robots, self.last = {}, {}

    def _rules(self, host_url):
        p = urlparse(host_url)
        key = f"{p.scheme}://{p.netloc}"
        if key not in self.robots:
            rp = RobotFileParser()
            r = self.s.get(f"{key}/robots.txt", timeout=30)
            if r.status_code == 200:
                rp.parse(r.text.splitlines())
            elif 400 <= r.status_code < 500:
                rp.parse([])                   # không có robots.txt: được phép
            else:
                raise IOError(f"không đọc được robots.txt ({r.status_code})")
            self.robots[key] = rp
        return self.robots[key]

    def get(self, url):
        rp = self._rules(url)
        agent = self.s.headers["User-Agent"]
        if not rp.can_fetch(agent, url):
            raise PermissionError("robots.txt không cho phép")
        host = urlparse(url).netloc
        wait = max(DELAY, float(rp.crawl_delay(agent) or 0)) - (time.time() - self.last.get(host, 0))
        if wait > 0:
            time.sleep(wait)
        self.last[host] = time.time()
        with self.s.get(url, timeout=60, stream=True) as r:
            r.raise_for_status()
            body, size = [], 0
            for part in r.iter_content(65536):
                size += len(part)
                if size > MAX_BYTES:
                    raise IOError("file quá lớn")
                body.append(part)
            return b"".join(body), r.headers.get("Content-Type", ""), r.url


def html_doc(body):
    """(tiêu đề, văn bản, các liên kết) của một trang. Văn bản lấy từ khối có nhiều chữ trong thẻ <p> nhất."""
    soup = BeautifulSoup(body, "lxml")
    title = norm((soup.find("h1") or soup.title or soup.new_tag("x")).get_text(" ", strip=True))
    links = [(a["href"], norm(a.get_text(" ", strip=True))) for a in soup.find_all("a", href=True)]
    for tag in soup(["script", "style", "nav", "header", "footer", "aside"]):
        tag.decompose()
    # trang ASP.NET/SharePoint (vd. mae.gov.vn) bọc cả trang trong một <form>: chỉ bỏ form nhỏ như ô tìm kiếm
    page_chars = len(soup.get_text(" ", strip=True))
    for tag in soup.find_all("form"):
        if len(tag.get_text(" ", strip=True)) < page_chars / 2:
            tag.decompose()
    blocks = soup.find_all(["article", "main", "div", "section"]) or [soup]
    best = max(blocks, key=lambda b: sum(len(p.get_text()) for p in b.find_all("p", recursive=False)) or 0, default=soup)
    paragraphs = [norm(p.get_text(" ", strip=True)) for p in best.find_all("p", recursive=False)]
    text = "\n".join(p for p in paragraphs if p)
    if len(text) < MIN_CHARS:
        text = "\n".join(norm(p.get_text(" ", strip=True)) for p in soup.find_all("p"))
    if len(text) < MIN_CHARS:
        # trang dàn chữ bằng <div>/<span> thay vì <p> (vd. sofri.org.vn): lấy khối nội dung theo tên class/id
        body_blocks = [b for b in soup.find_all(["div", "article", "section"])
                       if CONTENT_BLOCK.search(" ".join(b.get("class") or []) + " " + (b.get("id") or ""))]
        if body_blocks:
            best = max(body_blocks, key=lambda b: len(b.get_text(" ", strip=True)))
            # các <span> trong một dòng có thể cắt giữa chữ ("h"+"ạn"), nên nối không chèn ký tự; chỉ ngắt dòng sau khối
            for tag in best.find_all(["br", "p", "div", "li", "tr", "h2", "h3", "h4"]):
                tag.append("\n")
            for tag in best.find_all(["td", "th"]):
                tag.append(" ")
            lines = (re.sub(r"[ \t\xa0]+", " ", norm(ln)).strip() for ln in best.get_text("").splitlines())
            text = "\n".join(ln for ln in lines if ln)
    return title, text, links


def pdf_doc(body):
    from mekong.rag.ingest import pdf_pages
    pages = [norm(p) for p in pdf_pages(body)]
    return pages


def candidate(body, ctype, url, src, meta, raw_dir):
    """Lưu tài liệu và trả về một dòng ứng viên; trả None nếu không liên quan."""
    sha = hashlib.sha256(body).hexdigest()
    doc_id = f"{src['id']}_{sha[:8]}"
    if body[:5] == b"%PDF-" or "pdf" in ctype.lower():
        pages = pdf_doc(body)
        text, name, content, title = "\n".join(pages), f"{doc_id}.pdf", body, ""
        n_pages, ocr = len(pages), int(sum(len(p.strip()) < 50 for p in pages) > len(pages) / 2)
    else:
        title, text, _ = html_doc(body)
        name, content, n_pages, ocr = f"{doc_id}.txt", text.encode("utf-8"), 1, 0
        if len(text) < MIN_CHARS:
            return None
    title = meta.get("title") or title or urlparse(url).path.rsplit("/", 1)[-1]
    kw = keywords_in(f"{title} {text}")
    if not ocr and len(set(kw)) < MIN_KEYWORDS and not meta.get("title"):
        return None
    raw_dir.mkdir(parents=True, exist_ok=True)
    (raw_dir / name).write_bytes(content)
    year = str(meta.get("year") or infer_year(title, url, text[:3000]))
    return dict(doc_id=doc_id, title=title[:200], issuer=src["issuer"], year=year, doc_type=meta.get("doc_type") or src.get("doc_type", ""),
                provinces=meta.get("provinces") or src.get("provinces") or infer_provinces(f"{title} {text}"),
                topics=meta.get("topics") or infer_topics(f"{title} {text}"), language=src.get("language", "vi"), file=name, url=url,
                effective_date=year, status="active", source=src["id"], trust=src.get("trust", "C"), keywords="|".join(kw), n_pages=n_pages, n_chars=len(text),
                needs_ocr=ocr, sha256=sha, approve="", reviewer_note="")


def crawl_source(src, web, raw_dir, known, errors):
    """Tải các url liệt kê sẵn, rồi đi theo liên kết trong phạm vi `allow` từ các trang `start`."""
    rows, seen, fetched = [], set(), {}
    def take(url, meta):
        url = urldefrag(url)[0]
        if url in seen:
            # trang start trùng một url đã liệt kê: dùng lại nội dung đã tải để vẫn đi theo liên kết của nó
            return fetched.get(url)
        seen.add(url)
        try:
            body, ctype, final = web.get(url)
            fetched[url] = body, ctype, final
            sha = hashlib.sha256(body).hexdigest()
            # trang HTML đổi vài byte mỗi lần tải (bộ đếm, giờ), nên chống trùng theo cả mã băm lẫn url
            if sha in known or final in known:
                return body, ctype, final
            row = candidate(body, ctype, final, src, meta, raw_dir)
            if row:
                known.update((sha, final))
                rows.append(row)
            return body, ctype, final
        except Exception as e:                    # một link hỏng không được làm dừng cả lượt
            errors.append(dict(source=src["id"], url=url, error=f"{type(e).__name__}: {e}"[:200]))
            return None
    for item in src.get("urls", []):
        take(item["url"], item)
    allow, queue = re.compile(src["allow"]) if src.get("allow") else None, list(src.get("start", []))
    pages = 0
    while queue and pages < src.get("max_pages", 30):
        got = take(queue.pop(0), {})
        pages += 1
        if not got or got[0][:5] == b"%PDF-":
            continue
        for href, text in html_doc(got[0])[2]:
            link = urljoin(got[2], href)
            if link.startswith("http") and not SKIP_EXT.search(link) and link not in seen and (not allow or allow.search(link)) and keywords_in(f"{text} {link.replace('-', ' ')}"):
                queue.append(link)
    return rows


def promote(cfg):
    """Chép dòng approve=1 sang manifest. Dòng thiếu năm, tỉnh hoặc còn cần OCR thì báo lỗi, không nạp."""
    k = get_path(cfg, "knowledge")
    cand = pd.read_csv(k / "candidates.csv", dtype=str).fillna("")
    path = k / "manifest.csv"
    man = pd.read_csv(path, dtype=str).fillna("").reindex(columns=BASE_COLS).fillna("")
    chosen = cand[cand["approve"] == "1"]
    bad = chosen[(chosen["year"] == "") | (chosen["provinces"] == "") | (chosen["needs_ocr"] == "1")]
    if len(bad):
        print("Chưa nạp, cần sửa trong candidates.csv:", ", ".join(bad["doc_id"]))
    new = chosen.drop(bad.index)
    new = new[~new["doc_id"].isin(man["doc_id"])][BASE_COLS]
    pd.concat([man, new]).to_csv(path, index=False)
    print(f"Đã nạp thêm {len(new)} tài liệu, manifest có {len(man) + len(new)} tài liệu")
    return len(new)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="id của một nguồn trong sources.yaml")
    ap.add_argument("--promote", action="store_true")
    args = ap.parse_args(argv)
    cfg = load_config()
    if args.promote:
        promote(cfg)
        return
    k = get_path(cfg, "knowledge")
    path = k / "candidates.csv"
    old = pd.read_csv(path, dtype=str).fillna("") if path.exists() else pd.DataFrame(columns=CAND_COLS)
    known, web, rows, errors = set(old["sha256"]) | set(old["url"]), Polite(), [], []
    for src in yaml.safe_load((k / "sources.yaml").read_text(encoding="utf-8")):
        if not args.only or args.only == src["id"]:
            found = crawl_source(src, web, k / "raw", known, errors)
            print(f"{src['id']}: {len(found)} ứng viên mới")
            rows += found
    pd.concat([old, pd.DataFrame(rows, columns=CAND_COLS)]).to_csv(path, index=False)    # giữ nguyên các dòng đã duyệt
    pd.DataFrame(errors, columns=["source", "url", "error"]).to_csv(k / "crawl_errors.csv", index=False)
    print(f"Tổng {len(old) + len(rows)} ứng viên, {len(errors)} lỗi. Mở candidates.csv và ghi approve=1 cho tài liệu đạt.")


if __name__ == "__main__":
    main()
