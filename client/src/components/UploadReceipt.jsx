import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileImage,
  Loader2,
  UploadCloud,
  X
} from "lucide-react";
import { api } from "../lib/api.js";

const MAX_SIZE = 8 * 1024 * 1024;

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

export default function UploadReceipt({
  onUploaded,
  onError
}) {
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  function setSelectedFile(nextFile) {
    if (!nextFile) return;

    if (!ACCEPTED_TYPES.includes(nextFile.type)) {
      const message = "Please choose a JPG, PNG or WEBP receipt image.";
      setError(message);
      onError?.(message);
      return;
    }

    if (nextFile.size > MAX_SIZE) {
      const message = "Receipt image must be smaller than 8 MB.";
      setError(message);
      onError?.(message);
      return;
    }

    if (preview) URL.revokeObjectURL(preview);

    setFile(nextFile);
    setPreview(URL.createObjectURL(nextFile));
    setError("");
  }

  function clear() {
    if (preview) URL.revokeObjectURL(preview);

    setFile(null);
    setPreview("");
    setError("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragActive(false);
    setSelectedFile(event.dataTransfer.files?.[0]);
  }

  async function upload() {
    if (!file || loading) return;

    setLoading(true);
    setError("");

    try {
      const expense = await api.analyzeReceipt(file);
      clear();
      onUploaded?.(expense);
    } catch (requestError) {
      const message =
        requestError.status === 409
          ? requestError.message
          : requestError.message || "Could not scan this receipt.";

      setError(message);
      onError?.(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="upload-card" id="upload-receipt">
      <div className="section-heading">
        <div>
          <span className="eyebrow">AI receipt scanner</span>
          <h2>Add a new expense</h2>
          <p className="section-copy">
            Receipt images are processed in memory and are not stored on the server.
          </p>
        </div>

        <div className="section-icon">
          <Camera size={22} />
        </div>
      </div>

      {!preview ? (
        <button
          type="button"
          className={`dropzone ${dragActive ? "drag-active" : ""}`}
          onClick={() => inputRef.current?.click()}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
        >
          <div className="upload-icon">
            <UploadCloud size={32} />
          </div>

          <strong>{dragActive ? "Drop it here" : "Upload receipt photo"}</strong>

          <span>Drag & drop or click · JPG, PNG, WEBP · up to 8 MB</span>

          <span className="upload-chip">
            <FileImage size={15} />
            In-memory OCR
          </span>
        </button>
      ) : (
        <div className="preview-wrap">
          <img src={preview} alt="Receipt preview" />

          <div className="preview-overlay">
            <span>
              <CheckCircle2 size={16} />
              Ready to scan
            </span>
            <small>{file?.name}</small>
          </div>

          <button
            type="button"
            className="icon-btn preview-close"
            onClick={clear}
            aria-label="Remove image"
          >
            <X size={18} />
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => setSelectedFile(event.target.files?.[0])}
      />

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}

      <button
        type="button"
        className="primary-btn"
        disabled={!file || loading}
        onClick={upload}
      >
        {loading ? (
          <Loader2 className="spin" size={19} />
        ) : (
          <UploadCloud size={19} />
        )}

        {loading ? "AI is reading receipt..." : "Scan & save expense"}
      </button>
    </section>
  );
}
