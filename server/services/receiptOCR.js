import path from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";
import { createWorker } from "tesseract.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const langPath = path.join(__dirname, "..");

let workerPromise = null;

async function getWorker() {
  if (!workerPromise) {
    const debug =
      process.env.OCR_DEBUG === "true";

    if (debug) {
      console.log(
        "🤖 Initializing OCR worker..."
      );
    }

    const workerOptions = {
      langPath,
      gzip: false,
      cacheMethod: "none"
    };

    /*
      IMPORTANT:
      Do not set logger: undefined.

      Tesseract.js expects logger,
      when present, to be a function.
    */
    if (debug) {
      workerOptions.logger = (message) => {
        if (!message?.status) return;

        console.log(
          `OCR ${message.status}: ${Math.round(
            Number(message.progress || 0) * 100
          )}%`
        );
      };
    }

    workerOptions.errorHandler =
      (error) => {
        console.error(
          "❌ Tesseract worker error:",
          error
        );
      };

    workerPromise = createWorker(
      "eng",
      1,
      workerOptions
    )
      .then((worker) => {
        if (debug) {
          console.log(
            "✅ OCR worker ready"
          );
        }

        return worker;
      })
      .catch((error) => {
        workerPromise = null;

        console.error(
          "❌ OCR initialization failed:",
          error
        );

        throw error;
      });
  }

  return workerPromise;
}

export async function extractTextFromReceipt(
  file
) {
  if (!file?.buffer) {
    throw new Error(
      "Receipt image buffer is missing"
    );
  }

  try {
    /*
      Preprocess receipt for OCR.
      Image remains entirely in memory.
    */
    const processedImage =
      await sharp(file.buffer)
        .rotate()
        .resize({
          width: 1800,
          withoutEnlargement: true
        })
        .grayscale()
        .normalize()
        .sharpen()
        .png()
        .toBuffer();

    const worker =
      await getWorker();

    const { data } =
      await worker.recognize(
        processedImage
      );

    return {
      text:
        data?.text || "",

      confidence:
        Number.isFinite(
          Number(data?.confidence)
        )
          ? Number(
              data.confidence
            )
          : undefined
    };
  } catch (error) {
    console.error(
      "❌ Receipt OCR failed:",
      error
    );

    throw new Error(
      "OCR failed to read the receipt image"
    );
  }
}

export async function terminateOCR() {
  if (!workerPromise) return;

  try {
    const worker =
      await workerPromise;

    await worker.terminate();
  } catch (error) {
    console.error(
      "OCR shutdown error:",
      error
    );
  } finally {
    workerPromise = null;
  }
}