import os
import uuid
import json
from datetime import datetime
from pathlib import Path

from flask import Flask, render_template, request, jsonify, send_from_directory

app = Flask(__name__)

UPLOAD_FOLDER = Path(__file__).resolve().parent / "uploads"
UPLOAD_FOLDER.mkdir(exist_ok=True)
app.config["UPLOAD_FOLDER"] = str(UPLOAD_FOLDER)
app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024  # 50 MB

ALLOWED_EXTENSIONS = {
    # Documents
    ".pdf",
    ".doc",
    ".docx",
    ".odt",
    ".rtf",
    ".txt",
    ".md",
    ".tex",
    ".log",
    # Spreadsheets
    ".xls",
    ".xlsx",
    ".csv",
    ".tsv",
    ".ods",
    # Presentations
    ".ppt",
    ".pptx",
    ".odp",
    # Data / code
    ".json",
    ".xml",
    ".yaml",
    ".yml",
    ".html",
    ".htm",
    ".css",
    ".js",
    ".py",
    ".r",
    ".sql",
    # Images
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".svg",
    ".webp",
    ".bmp",
    ".tiff",
    ".tif",
    # Archives
    ".zip",
    ".tar",
    ".gz",
    ".7z",
    ".rar",
    # E-books / publishing
    ".epub",
    ".mobi",
}

CATEGORY_MAP = {
    "Documents": {".pdf", ".doc", ".docx", ".odt", ".rtf", ".txt", ".md", ".tex", ".log"},
    "Spreadsheets": {".xls", ".xlsx", ".csv", ".tsv", ".ods"},
    "Presentations": {".ppt", ".pptx", ".odp"},
    "Data & Code": {".json", ".xml", ".yaml", ".yml", ".html", ".htm", ".css", ".js", ".py", ".r", ".sql"},
    "Images": {".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".bmp", ".tiff", ".tif"},
    "Archives": {".zip", ".tar", ".gz", ".7z", ".rar"},
    "E-books": {".epub", ".mobi"},
}

METADATA_FILE = UPLOAD_FOLDER / "metadata.json"


def _load_metadata() -> list[dict]:
    if METADATA_FILE.exists():
        return json.loads(METADATA_FILE.read_text())
    return []


def _save_metadata(records: list[dict]):
    METADATA_FILE.write_text(json.dumps(records, indent=2))


def _allowed(filename: str) -> bool:
    return Path(filename).suffix.lower() in ALLOWED_EXTENSIONS


def _human_size(num_bytes: int) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if abs(num_bytes) < 1024:
            return f"{num_bytes:.1f} {unit}"
        num_bytes /= 1024
    return f"{num_bytes:.1f} TB"


def _category_for(ext: str) -> str:
    for cat, exts in CATEGORY_MAP.items():
        if ext in exts:
            return cat
    return "Other"


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/allowed-types")
def allowed_types():
    return jsonify(
        extensions=sorted(ALLOWED_EXTENSIONS),
        categories={k: sorted(v) for k, v in CATEGORY_MAP.items()},
    )


@app.route("/api/upload", methods=["POST"])
def upload():
    if "files" not in request.files:
        return jsonify(error="No files provided"), 400

    files = request.files.getlist("files")
    if not files:
        return jsonify(error="No files selected"), 400

    results = []
    metadata = _load_metadata()

    for f in files:
        if not f.filename:
            continue

        if not _allowed(f.filename):
            ext = Path(f.filename).suffix.lower()
            results.append(dict(
                filename=f.filename,
                success=False,
                error=f"File type '{ext}' is not supported. Supported types: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
            ))
            continue

        ext = Path(f.filename).suffix.lower()
        unique_name = f"{uuid.uuid4().hex}{ext}"
        dest = UPLOAD_FOLDER / unique_name

        f.save(str(dest))
        size = dest.stat().st_size

        record = dict(
            id=unique_name,
            original_name=f.filename,
            ext=ext,
            category=_category_for(ext),
            size=size,
            human_size=_human_size(size),
            uploaded_at=datetime.utcnow().isoformat(),
        )
        metadata.append(record)
        results.append(dict(filename=f.filename, success=True, record=record))

    _save_metadata(metadata)
    return jsonify(results=results)


@app.route("/api/documents")
def list_documents():
    return jsonify(documents=_load_metadata())


@app.route("/api/documents/<doc_id>", methods=["DELETE"])
def delete_document(doc_id):
    metadata = _load_metadata()
    record = next((r for r in metadata if r["id"] == doc_id), None)
    if not record:
        return jsonify(error="Not found"), 404

    path = UPLOAD_FOLDER / doc_id
    if path.exists():
        path.unlink()

    metadata = [r for r in metadata if r["id"] != doc_id]
    _save_metadata(metadata)
    return jsonify(success=True)


@app.route("/uploads/<path:filename>")
def serve_upload(filename):
    return send_from_directory(app.config["UPLOAD_FOLDER"], filename)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
