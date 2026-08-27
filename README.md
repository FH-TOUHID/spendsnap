# SpendSnap AI

A production-style receipt expense manager built for hackathon demos.

The UI is based on the supplied SpendSnap preview design, but this project
connects it to a real Express/MongoDB backend and adds reliable product
features: OCR scanning, duplicate detection, no receipt-image persistence,
editable OCR results, multi-chart analytics, a 14-day activity trend, search,
sorting, category filtering, CSV export, loading/error states and deployment
configuration.

## Architecture

```text
React + Vite (Vercel)
        |
        | HTTPS JSON / multipart
        v
Express API + Sharp + Tesseract.js (Render)
        |
        v
MongoDB Atlas
```

Receipt images are processed in memory with Multer `memoryStorage()`. They are
not written to an `uploads/` directory and are not stored in MongoDB. Only a
SHA-256 fingerprint is retained to reject an identical image if it is uploaded
again.

## Features

- Drag-and-drop receipt upload
- JPG / PNG / WEBP validation, max 8 MB
- Sharp preprocessing + Tesseract.js OCR
- Merchant, date, subtotal, tax, total, currency and simple item extraction
- Weighted category classification with conflict handling
- Exact-image duplicate detection before OCR
- Manual edit/correction of extracted expenses
- Delete expense with confirmation
- Total spend and "This month" (based on `createdAt`, i.e. added this month)
- Base-currency analytics so mixed currencies are not silently added together
- Bar, pie, donut and histogram analytics
- 14-day added-spend trend
- Search, category filter and amount/date sorting
- CSV export
- Responsive layout and toast/error/loading states
- `/api/health` endpoint
- Render and Vercel deployment-ready environment configuration

## Requirements

- Node.js 20.19+ (matches Vite 8 requirements and modern Sharp)
- MongoDB Atlas or a local MongoDB instance

## 1. Install

From the repository root:

```bash
npm run install:all
```

Or install each side separately:

```bash
cd client && npm install
cd ../server && npm install
```

## 2. Configure the backend

Copy:

```bash
cp server/.env.example server/.env
```

Then set your MongoDB URI.

Example:

```env
PORT=5000
MONGO_URI=mongodb+srv://USERNAME:PASSWORD@cluster.mongodb.net/spendsnap
CLIENT_URLS=http://localhost:5173
BASE_CURRENCY=BDT
OCR_DEBUG=false
```

If your MongoDB password contains characters such as `@`, `#`, `/`, `:` or
`?`, URL-encode the password in the connection string.

## 3. Configure the frontend

Copy:

```bash
cp client/.env.example client/.env
```

Local value:

```env
VITE_API_URL=http://localhost:5000/api
```

Vite only exposes variables prefixed with `VITE_` to browser code. Never put
private database credentials or API secrets in a `VITE_*` variable.

## 4. Run locally

Terminal 1:

```bash
npm run dev:server
```

Terminal 2:

```bash
npm run dev:client
```

Open:

```text
http://localhost:5173
```

Optional hackathon/demo seed (only inserts when the collection is empty):

```bash
cd server
npm run seed:demo
```

Health check:

```text
http://localhost:5000/api/health
```

## API

### `POST /api/expenses/analyze`

Multipart field name: `receipt`.

The API:
1. validates the image,
2. hashes it,
3. rejects an identical duplicate,
4. OCRs it in memory,
5. parses/categorizes it,
6. saves only structured expense data and the hash.

### `GET /api/expenses`

Returns all expenses, newest-added first.

### `GET /api/expenses/analytics`

Returns all-time base-currency spend, spend added this month, receipt count,
top category, category breakdown and foreign-currency exclusion count.

### `PATCH /api/expenses/:id`

Allows correction of OCR output.

### `DELETE /api/expenses/:id`

Deletes an expense. There is no image file to clean up.

## Currency behavior

`BASE_CURRENCY` defaults to `BDT`.

Expense records can retain a detected foreign currency, but summary analytics
only add values in `BASE_CURRENCY`; otherwise values such as `54 CHF` and
`54 BDT` would be mathematically invalid to add without an FX conversion
service. The UI surfaces when foreign-currency records are excluded.

If your hackathon scope guarantees BDT-only receipts, keep `BASE_CURRENCY=BDT`
and no additional setup is required.

## Duplicate behavior

The duplicate detector uses SHA-256 of the original image bytes. It catches the
same exact image uploaded repeatedly. A screenshot or recompressed version of
the same physical receipt produces different bytes and is intentionally not
blocked, avoiding false positives between legitimate receipts with identical
merchant/date/amount values.

## Deploy backend to Render

Create a Render Web Service from the repo, or use the included `render.yaml`.

Recommended settings:

```text
Root Directory: server
Build Command: npm install
Start Command: npm start
Health Check Path: /api/health
```

Environment variables:

```env
MONGO_URI=...
CLIENT_URLS=https://YOUR-VERCEL-APP.vercel.app
BASE_CURRENCY=BDT
NODE_ENV=production
```

The server listens on Render's `PORT` and `0.0.0.0`.

For a live hackathon judging session, a non-sleeping Render plan is safer than
a sleeping free instance because OCR startup is CPU/memory intensive.

## Deploy frontend to Vercel

Import the same repository and set:

```text
Root Directory: client
Framework: Vite
Build Command: npm run build
Output Directory: dist
```

Environment variable:

```env
VITE_API_URL=https://YOUR-RENDER-SERVICE.onrender.com/api
```

Then update Render `CLIENT_URLS` to include the final Vercel origin.

## Production demo checklist

- Open the production Vercel URL on desktop and mobile
- Verify `/api/health` reports `database: "connected"`
- Upload a clear BDT receipt
- Confirm merchant/total/category and correct with Edit if OCR is imperfect
- Upload the same exact file again and verify duplicate rejection
- Switch Bar / Pie / Donut / Histogram
- Verify the 14-day trend
- Search and filter expenses
- Export CSV
- Delete a test record
- Reload the page and confirm MongoDB persistence

## Notes on OCR

OCR is probabilistic. The app deliberately includes edit/correction UX instead
of pretending OCR is always perfect. Clear, well-lit, uncropped receipt images
with readable totals perform best.

The English traineddata file is loaded locally from `server/eng.traineddata`,
so the server does not need to save uploaded receipt images or fetch language
data for every OCR job.
