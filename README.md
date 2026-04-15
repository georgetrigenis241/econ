# Document Upload

A web application for uploading and managing documents of **any** common format — not just PDFs.

## Supported file types

| Category | Extensions |
|---|---|
| Documents | `.pdf` `.doc` `.docx` `.odt` `.rtf` `.txt` `.md` `.tex` `.log` |
| Spreadsheets | `.xls` `.xlsx` `.csv` `.tsv` `.ods` |
| Presentations | `.ppt` `.pptx` `.odp` |
| Data & Code | `.json` `.xml` `.yaml` `.yml` `.html` `.htm` `.css` `.js` `.py` `.r` `.sql` |
| Images | `.png` `.jpg` `.jpeg` `.gif` `.svg` `.webp` `.bmp` `.tiff` `.tif` |
| Archives | `.zip` `.tar` `.gz` `.7z` `.rar` |
| E-books | `.epub` `.mobi` |

## Quick start

```bash
pip install -r requirements.txt
python app.py
```

Then open http://localhost:5000 in your browser.

## Features

- Drag-and-drop **and** click-to-browse upload
- Accepts 40+ file types across seven categories
- Upload progress indicator
- Document list with download and delete actions
- 50 MB max file size
