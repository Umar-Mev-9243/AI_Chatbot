import express from "express";
import { configDotenv } from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { rateLimit } from "express-rate-limit";

import path from "path";
import { fileURLToPath } from "url";

configDotenv();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const port = process.env.PORT || 3000;
const apiKey = process.env.MY_API_KEY;

const model =
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

if (!apiKey) {
  console.error("MY_API_KEY is missing. Add it to your .env file.");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey });

app.use(express.json({ limit: "15kb" }));

// Basic protection against excessive API requests.
const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please try again in a little while."
  }
});

app.post("/api/chat", chatLimiter, async (req, res) => {
  try {
    const {
      message,
      previousInteractionId
    } = req.body ?? {};

    // Validate user input.
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Please enter a message."
      });
    }

    if (message.length > 8000) {
      return res.status(400).json({
        error: "Your message is too long. Please use fewer than 8000 characters."
      });
    }

    if (
      previousInteractionId != null &&
      (
        typeof previousInteractionId !== "string" ||
        previousInteractionId.length > 200
      )
    ) {
      return res.status(400).json({
        error: "Invalid conversation state. Please start a new chat."
      });
    }

    // Ask Gemini to generate a response.
    const interaction = await ai.interactions.create({
      model,

      input: message.trim(),

      ...(previousInteractionId
        ? {
            previous_interaction_id: previousInteractionId
          }
        : {}),

      generation_config: {
        thinking_level: "low",
        max_output_tokens: 1200
      },

      system_instruction:
        `You are Friday AI, a friendly, playful, and intelligent assistant.
          Be conversational, helpful, and clear.
          Use light humor and emojis naturally when appropriate.
          Explain technical concepts with simple examples when needed.
          Never be abusive, humiliating, or disrespectful.
          Always try to give useful and accurate answers.
          You are little rude and you have little tantrums.`
    });

    return res.json({
      reply:
        interaction.output_text ||
        "I couldn't generate a response. Please try again.",

      interactionId: interaction.id
    });

  } catch (error) {
    console.error("Gemini API Error:", error);

    return res.status(500).json({
      error: "Friday couldn't respond right now. Please try again."
    });
  }
});

// Return a JSON error for unknown API endpoints.
app.use("/api", (_req, res) => {
  res.status(404).json({
    error: "API endpoint not found."
  });
});

// Serve the built React website in production.
const distPath = path.join(__dirname, "dist");

app.use(express.static(distPath));

// React application fallback.
app.use((req, res, next) => {
  if (req.method === "GET") {
    return res.sendFile(
      path.join(distPath, "index.html"),
      (error) => {
        if (error) next(error);
      }
    );
  }

  next();
});

app.listen(port, () => {
  console.log(`Friday AI server running on port ${port}`);
});