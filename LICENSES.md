# Third-party licenses

SpendSnap AI is distributed under the MIT License. It depends on open-source
packages with their own licenses. The package manifests are the source of
truth for the exact dependency versions installed.

| Package | Purpose | License |
| --- | --- | --- |
| React / React DOM | UI runtime | MIT |
| Vite / @vitejs/plugin-react | Frontend tooling | MIT |
| Recharts | Charts | MIT |
| lucide-react | Icons | ISC |
| Express | HTTP API | MIT |
| Mongoose | MongoDB ODM | MIT |
| Multer | Multipart upload parsing | MIT |
| cors | CORS middleware | MIT |
| dotenv | Environment configuration | BSD-2-Clause |
| Sharp | Image preprocessing | Apache-2.0 |
| Tesseract.js | OCR runtime | Apache-2.0 |

`server/eng.traineddata` is an English Tesseract language data file and is
included only to make server-side OCR deterministic without storing receipt
images. Review the upstream Tesseract/tessdata licensing terms before
redistributing a modified language-data file.
