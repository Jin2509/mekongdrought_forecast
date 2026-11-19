"""Đóng băng mô hình: ghi và kiểm tra mã băm mọi file trong models/<version>/."""
import hashlib
from pathlib import Path

NAME = "FROZEN.sha256"


def _sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def write(model_dir):
    model_dir = Path(model_dir)
    lines = [f"{_sha(p)}  {p.name}" for p in sorted(model_dir.iterdir()) if p.name != NAME]
    (model_dir / NAME).write_text("\n".join(lines) + "\n")


def check(model_dir):
    """Trả danh sách file sai mã băm hoặc bị thiếu. Rỗng là đạt."""
    model_dir = Path(model_dir)
    manifest = model_dir / NAME
    if not manifest.exists():
        return [NAME]
    bad = []
    for line in manifest.read_text().splitlines():
        digest, name = line.split("  ", 1)
        if not (model_dir / name).exists() or _sha(model_dir / name) != digest:
            bad.append(name)
    return bad
