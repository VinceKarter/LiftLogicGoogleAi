import express, { type Request, type Response } from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import axios from "axios";
import dotenv from "dotenv";
import cors from "cors";

dotenv.config();

type Exercise = {
  id: string | number;
  name: string;
  muscle: string;
  difficulty: string;
  instructions: string;
  equipment: string;
  image: string | null;
};

type CachedExercises = {
  data: Exercise[];
  fetchedAt: number;
};

const EXERCISE_CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour

function getEnv(name: string): string | undefined {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    return undefined;
  }
  return value;
}

function buildExerciseDbHeaders(): Record<string, string> | null {
  const rapidApiKey = getEnv("RAPIDAPI_KEY");
  if (!rapidApiKey) {
    return null;
  }

  return {
    "X-RapidAPI-Key": rapidApiKey,
    "X-RapidAPI-Host": "exercisedb.p.rapidapi.com",
  };
}

function buildWgerHeaders(): Record<string, string> | null {
  const wgerKey = getEnv("WGER_API_KEY");
  if (!wgerKey) {
    return null;
  }

  return {
    Authorization: `Token ${wgerKey}`,
  };
}

function normalizeExerciseDbResults(rawExercises: any[]): Exercise[] {
  return rawExercises.map((ex) => ({
    id: ex.id,
    name: ex.name,
    muscle: ex.target || ex.bodyPart,
    difficulty: "N/A",
    instructions: Array.isArray(ex.instructions) ? ex.instructions.join(" ") : ex.instructions,
    equipment: ex.equipment,
    image: ex.gifUrl,
  }));
}

function normalizeWgerInfoResults(results: any[]): Exercise[] {
  return results.map((ex) => ({
    id: ex.id,
    name: ex.name,
    muscle: ex.category?.name || "General",
    difficulty: "N/A",
    instructions: (ex.description || "").replace(/<[^>]*>?/gm, ""),
    equipment: ex.equipment?.map((e: any) => e.name).join(", ") || "None",
    image: ex.images?.find((img: any) => img.is_main)?.image || ex.images?.[0]?.image || null,
  }));
}

function normalizeWgerSearchResults(suggestions: any[]): Exercise[] {
  return suggestions.map((suggestion) => ({
    id: suggestion.data?.id,
    name: suggestion.value,
    muscle: suggestion.data?.category || "General",
    difficulty: "N/A",
    instructions: "Search for more details in the library.",
    equipment: "Various",
    image: suggestion.data?.image_thumbnail ? `https://wger.de${suggestion.data.image_thumbnail}` : null,
  }));
}

function filterByName(exercises: Exercise[], name: string | undefined): Exercise[] {
  if (!name) {
    return exercises;
  }
  const searchTerm = name.toLowerCase();
  return exercises.filter((exercise) => exercise.name.toLowerCase().includes(searchTerm));
}

async function startServer() {
  const app = express();
  const port = 3000;

  app.use(cors());
  app.use(express.json());

  let cachedExercises: CachedExercises | null = null;

  app.get("/api/exercises", async (req: Request, res: Response) => {
    const nameParam = req.query.name;
    const name = typeof nameParam === "string" ? nameParam.trim() : undefined;

    try {
      const isCacheFresh =
        cachedExercises && Date.now() - cachedExercises.fetchedAt < EXERCISE_CACHE_TTL_MS;
      if (isCacheFresh && cachedExercises) {
        return res.json(filterByName(cachedExercises.data, name));
      }

      const exerciseHeaders = buildExerciseDbHeaders();
      if (exerciseHeaders) {
        try {
          const response = await axios.get("https://exercisedb.p.rapidapi.com/exercises", {
            params: { limit: 100 },
            headers: exerciseHeaders,
            timeout: 10000,
          });

          const normalized = normalizeExerciseDbResults(response.data);
          cachedExercises = { data: normalized, fetchedAt: Date.now() };
          return res.json(filterByName(normalized, name));
        } catch (rapidApiError: any) {
          console.error("ExerciseDB failed, trying Wger fallback:", rapidApiError.message);
        }
      }

      const wgerHeaders = buildWgerHeaders();
      if (!wgerHeaders) {
        return res.status(503).json({
          error:
            "Exercise service is not configured. Set RAPIDAPI_KEY and/or WGER_API_KEY in .env.local.",
        });
      }

      if (name) {
        const searchResponse = await axios.get("https://wger.de/api/v2/exercise/search/", {
          params: { term: name },
          headers: wgerHeaders,
          timeout: 10000,
        });
        return res.json(normalizeWgerSearchResults(searchResponse.data.suggestions || []));
      }

      const response = await axios.get("https://wger.de/api/v2/exerciseinfo/", {
        params: { language: 2, limit: 50 },
        headers: wgerHeaders,
        timeout: 10000,
      });
      return res.json(normalizeWgerInfoResults(response.data.results || []));
    } catch (error: any) {
      console.error("All exercise APIs failed:", error.message);
      return res.status(500).json({ error: "Failed to fetch exercises" });
    }
  });

  app.get("/api/nutrition/search", async (req: Request, res: Response) => {
    const query = typeof req.query.query === "string" ? req.query.query.trim() : "";
    const spoonacularApiKey = getEnv("SPOONACULAR_API_KEY");

    if (!spoonacularApiKey) {
      return res.status(503).json({ error: "SPOONACULAR_API_KEY is not configured" });
    }

    if (!query) {
      return res.status(400).json({ error: "Query is required" });
    }

    try {
      const response = await axios.get("https://api.spoonacular.com/food/ingredients/search", {
        params: { query, apiKey: spoonacularApiKey },
        timeout: 10000,
      });
      return res.json(response.data);
    } catch (error: any) {
      console.error("Spoonacular Search Error:", error.message);
      return res.status(500).json({ error: "Failed to search food" });
    }
  });

  app.get("/api/nutrition/info/:id", async (req: Request, res: Response) => {
    const { id } = req.params;
    const spoonacularApiKey = getEnv("SPOONACULAR_API_KEY");

    if (!spoonacularApiKey) {
      return res.status(503).json({ error: "SPOONACULAR_API_KEY is not configured" });
    }

    try {
      const response = await axios.get(
        `https://api.spoonacular.com/food/ingredients/${id}/information`,
        {
          params: { amount: 100, unit: "grams", apiKey: spoonacularApiKey },
          timeout: 10000,
        },
      );
      return res.json(response.data);
    } catch (error: any) {
      console.error("Spoonacular Info Error:", error.message);
      return res.status(500).json({ error: "Failed to fetch food info" });
    }
  });

  app.get("/api/nutrition/barcode/:upc", async (req: Request, res: Response) => {
    const { upc } = req.params;
    const spoonacularApiKey = getEnv("SPOONACULAR_API_KEY");

    if (!spoonacularApiKey) {
      return res.status(503).json({ error: "SPOONACULAR_API_KEY is not configured" });
    }

    try {
      const response = await axios.get(`https://api.spoonacular.com/food/products/upc/${upc}`, {
        params: { apiKey: spoonacularApiKey },
        timeout: 10000,
      });
      return res.json(response.data);
    } catch (error: any) {
      console.error("Spoonacular Barcode Error:", error.message);
      return res.status(500).json({ error: "Failed to fetch product by barcode" });
    }
  });

  const checkIns: any[] = [];
  app.post("/api/checkin", (req: Request, res: Response) => {
    const checkIn = { ...req.body, id: Date.now(), date: new Date().toISOString() };
    checkIns.push(checkIn);
    res.json({ success: true, checkIn });
  });

  app.get("/api/checkin", (_req: Request, res: Response) => {
    res.json(checkIns);
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

startServer();
