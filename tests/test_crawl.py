"""Kiểm tra crawler không cần mạng."""
import pandas as pd
import pytest

from mekong.rag import crawl as c


class FakeResp:
    def __init__(self, text="", status=200):
        self.text, self.status_code = text, status


class FakeSession:
    headers = {"User-Agent": "test"}
    def __init__(self, robots):
        self.robots = robots
    def get(self, url, **kw):
        return FakeResp(self.robots)


def test_robots_blocks_disallowed_url():
    web = c.Polite(FakeSession("User-agent: *\nDisallow: /secret"))
    with pytest.raises(PermissionError):
        web.get("https://example.gov.vn/secret/a.pdf")


def test_infer_provinces():
    assert c.infer_provinces("Tỉnh Bến Tre ... Bến Tre") == "BT"
    assert c.infer_provinces("Vùng Đồng bằng sông Cửu Long") == "DBSCL"
    assert c.infer_provinces("Không nêu địa phương") == ""


def test_html_doc_ignores_navigation():
    body = ("<html><title>T</title><body><nav><p>menu dài</p></nav><article>" + "<p>Xâm nhập mặn và hạn hán ở đồng bằng.</p>" * 30 + "</article></body></html>").encode()
    title, text, _ = c.html_doc(body)
    assert title == "T" and "menu" not in text and "Xâm nhập mặn" in text


def test_irrelevant_page_is_not_saved(tmp_path):
    body = ("<html><body><article>" + "<p>Tin thể thao cuối tuần của địa phương.</p>" * 30 + "</article></body></html>").encode()
    assert c.candidate(body, "text/html", "https://a.vn/x", dict(id="s", issuer="i"), {}, tmp_path) is None
    assert not list(tmp_path.iterdir())


def test_promote_needs_approval_and_metadata(tmp_path):
    cfg = dict(paths=dict(knowledge=str(tmp_path)))
    good = {k: "x" for k in c.CAND_COLS} | dict(doc_id="ok", year="2024", provinces="BT", needs_ocr="0", approve="1")
    rows = [good, good | dict(doc_id="not_approved", approve=""), good | dict(doc_id="no_year", year=""), good | dict(doc_id="scan", needs_ocr="1")]
    pd.DataFrame(rows).to_csv(tmp_path / "candidates.csv", index=False)
    pd.DataFrame(columns=c.BASE_COLS).to_csv(tmp_path / "manifest.csv", index=False)
    assert c.promote(cfg) == 1
    assert c.promote(cfg) == 0                                  # chạy lại không nạp trùng
    assert list(pd.read_csv(tmp_path / "manifest.csv")["doc_id"]) == ["ok"]
