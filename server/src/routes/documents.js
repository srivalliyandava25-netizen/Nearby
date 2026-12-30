import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  GeminiBusyError,
  generateGeminiContent,
} from "../utils/gemini.js";

const router = Router();
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + 64 * 1024;
const ALLOWED_TYPES = new Map([
  ["application/pdf", "PDF"],
  ["image/jpeg", "JPG"],
  ["image/png", "PNG"],
]);

function hasValidSignature(mimeType, data) {
  if (mimeType === "application/pdf") {
    return data.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (mimeType === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return false;
}

function readMultipartFile(req) {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers["content-type"] || "");
    const match = contentType.match(/^multipart\/form-data;\s*boundary=(?:"([^"]+)"|([^;]+))/i);
    if (!match) {
      reject(new Error("Please upload the document as multipart form data."));
      return;
    }

    const boundary = Buffer.from(`--${match[1] || match[2]}`);
    const chunks = [];
    let total = 0;
    let settled = false;

    function fail(error) {
      if (settled) return;
      settled = true;
      reject(error);
    }

    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_REQUEST_BYTES) {
        const error = new Error("The upload is too large. Maximum file size is 5 MB.");
        error.status = 413;
        fail(error);
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on("error", fail);
    req.on("end", () => {
      if (settled) return;
      const body = Buffer.concat(chunks);
      const headerEnd = body.indexOf(Buffer.from("\r\n\r\n"));
      if (headerEnd < 0) {
        fail(new Error("The uploaded file could not be read."));
        return;
      }

      const headers = body.subarray(0, headerEnd).toString("latin1");
      if (!/name="file"/i.test(headers)) {
        fail(new Error("Please upload a file in the file field."));
        return;
      }

      const fileStart = headerEnd + 4;
      const fileEnd = body.indexOf(Buffer.from("\r\n"), fileStart);
      const boundaryStart = body.indexOf(boundary, fileStart);
      const dataEnd = boundaryStart >= 0 ? boundaryStart - 2 : fileEnd;
      if (dataEnd <= fileStart) {
        fail(new Error("The uploaded file is empty."));
        return;
      }

      const disposition = headers.match(/content-disposition:[^\r\n]*filename="([^"]*)"/i);
      const typeMatch = headers.match(/content-type:\s*([^\r\n]+)/i);
      resolve({
        filename: disposition?.[1] || "upload",
        mimeType: (typeMatch?.[1] || "").trim().toLowerCase(),
        data: body.subarray(fileStart, dataEnd),
      });
    });
  });
}

router.use(requireAuth);

router.post("/extract", async (req, res) => {
  try {
    const file = await readMultipartFile(req);
    if (!ALLOWED_TYPES.has(file.mimeType)) {
      return res.status(400).json({
        error: "Upload a PDF, JPG, or PNG file.",
      });
    }
    if (file.data.length > MAX_FILE_BYTES) {
      return res.status(413).json({
        error: "The file is too large. Maximum file size is 5 MB.",
      });
    }
    if (!hasValidSignature(file.mimeType, file.data)) {
      return res.status(400).json({
        error: "The file content does not match a valid PDF, JPG, or PNG document.",
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: "Document extraction is not configured on the server.",
      });
    }

    const prompt = `Extract trip details from this call letter or hall ticket.
Return ONLY valid JSON with exactly these string fields:
{
  "purpose": "Interview | Exam | Medical | Work | Tourism | Other |",
  "date": "YYYY-MM-DD or empty string",
  "reportingTime": "HH:mm or empty string",
  "venueAddress": "exact venue/address text or empty string"
}

Rules:
1. Copy only values that are clearly printed in the document.
2. Leave a field as an empty string when it is missing, ambiguous, or unclear.
3. Never guess, infer, normalize an unclear value, or use outside knowledge.
4. Choose purpose only when the document clearly indicates one of the listed purposes; otherwise return an empty string.
5. Do not extract a start time, exam duration, or issue date as reportingTime/date unless it is clearly the event date and reporting time.`;

    const response = await generateGeminiContent({
      apiKey,
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: file.mimeType,
                data: file.data.toString("base64"),
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0,
      },
    });

    if (!response.ok) {
      return res.status(502).json({
        error: "Could not extract details from this document. Please enter them manually.",
      });
    }

    const responseData = await response.json();
    const rawText = responseData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    let extracted;
    try {
      extracted = JSON.parse(rawText);
    } catch {
      return res.status(502).json({
        error: "The document details could not be read clearly. Please enter them manually.",
      });
    }

    const allowedPurposes = new Set([
      "Interview",
      "Exam",
      "Medical",
      "Work",
      "Tourism",
      "Other",
    ]);
    const purpose = allowedPurposes.has(extracted?.purpose)
      ? extracted.purpose
      : "";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(extracted?.date || ""))
      ? extracted.date
      : "";
    const reportingTime = /^\d{2}:\d{2}$/.test(
      String(extracted?.reportingTime || "")
    )
      ? extracted.reportingTime
      : "";

    return res.json({
      extracted: {
        purpose,
        date,
        reportingTime,
        venueAddress:
          typeof extracted?.venueAddress === "string"
            ? extracted.venueAddress.trim()
            : "",
      },
    });
  } catch (err) {
    if (err instanceof GeminiBusyError) {
      return res.status(503).json({ error: err.message });
    }
    console.error("Document extraction error:", err.message);
    return res.status(err.status || 400).json({
      error: err.message || "Could not read the uploaded document.",
    });
  }
});

export default router;
