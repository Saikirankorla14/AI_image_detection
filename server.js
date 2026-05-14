require("dotenv").config();
const express = require("express");
const multer = require("multer");
const fetch = require("node-fetch");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// Store image in memory (no disk write needed)
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    groqConfigured: !!process.env.GROQ_API_KEY,
  });
});

// Analyze image route
app.post("/api/analyze", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file uploaded" });
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || apiKey === "your_groq_api_key_here") {
      return res.status(500).json({
        error: "Groq API key not configured. Please set GROQ_API_KEY in your .env file.",
      });
    }

    const base64Image = req.file.buffer.toString("base64");
    const mimeType = req.file.mimetype;

    const prompt = `You are an expert ML-based AI image detection system. Analyze this image and determine whether it is AI-generated or a real photograph.

Perform deep analysis across these ML signals:
1. Texture coherence — does texture look synthetically smooth or naturally random?
2. Edge sharpness — AI often has unnaturally perfect or inconsistently blurred edges
3. Facial anatomy — check ears, hands, teeth, eyes for AI artifacts
4. Background plausibility — AI backgrounds often have impossible or incoherent elements
5. Lighting consistency — does light direction, shadows, and reflections match?
6. Noise patterns — real photos have sensor noise; AI images often lack or fake it
7. Metadata signals — composition, depth of field, perspective distortion
8. Text rendering — AI struggles with legible embedded text
9. Fine details — hair, fabric weave, skin pores under scrutiny

Respond ONLY with a valid JSON object (no markdown, no extra text):
{
  "verdict": "ai_generated" | "real_photo" | "uncertain",
  "ai_probability": 0-100,
  "real_probability": 0-100,
  "confidence": "high" | "medium" | "low",
  "signals": [
    { "name": "Texture coherence", "score": 0-100, "finding": "brief finding", "flag": "ai" | "real" | "neutral" },
    { "name": "Edge sharpness", "score": 0-100, "finding": "brief finding", "flag": "ai" | "real" | "neutral" },
    { "name": "Facial/object anatomy", "score": 0-100, "finding": "brief finding", "flag": "ai" | "real" | "neutral" },
    { "name": "Lighting consistency", "score": 0-100, "finding": "brief finding", "flag": "ai" | "real" | "neutral" },
    { "name": "Noise & grain pattern", "score": 0-100, "finding": "brief finding", "flag": "ai" | "real" | "neutral" },
    { "name": "Background plausibility", "score": 0-100, "finding": "brief finding", "flag": "ai" | "real" | "neutral" }
  ],
  "detected_features": ["feature1", "feature2", "feature3", "feature4", "feature5"],
  "reasoning": "2-3 sentence expert explanation of the overall determination and key evidence."
}`;

    const groqResponse = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "meta-llama/llama-4-scout-17b-16e-instruct",
          max_tokens: 1200,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image_url",
                  image_url: { url: `data:${mimeType};base64,${base64Image}` },
                },
                { type: "text", text: prompt },
              ],
            },
          ],
        }),
      }
    );

    if (!groqResponse.ok) {
      const errData = await groqResponse.json();
      return res.status(groqResponse.status).json({
        error: errData.error?.message || "Groq API error",
      });
    }

    const data = await groqResponse.json();
    let raw = data.choices[0].message.content.trim();
    raw = raw.replace(/```json|```/g, "").trim();

    const result = JSON.parse(raw);
    res.json({ success: true, result });
  } catch (err) {
    console.error("Analysis error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Catch multer errors
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError || err.message) {
    return res.status(400).json({ error: err.message });
  }
  next(err);
});

app.listen(PORT, () => {
  console.log(`\n🚀 AI Image Detector running at http://localhost:${PORT}`);
  console.log(
    `🔑 Groq API key: ${process.env.GROQ_API_KEY ? "configured ✅" : "NOT SET ❌ — edit .env"}\n`
  );
});
