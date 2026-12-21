
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import authRoutes from "./src/routes/authRoutes.js";
import productRoutes from "./src/routes/productRoutes.js";
import orderRoutes from "./src/routes/orderRoutes.js";
import adminRoutes from "./src/routes/adminRoutes.js";
import storeRoutes from "./src/routes/storeRoutes.js";

dotenv.config();

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map(origin => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// CORS CONFIGURATION
app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);

    const normalized = origin.replace(/\/+$/, "");

    // Allow the FORME MENS Vercel frontend
    const isVercelFrontend =
      /^https:\/\/forme-mens-76lr(?:-[a-z0-9-]+-forme-mens)?\.vercel\.app$/i.test(normalized);

    // Allow local development
    const isLocal =
      /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(normalized);

    if (
      allowedOrigins.includes(normalized) ||
      isVercelFrontend ||
      isLocal
    ) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true
}));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"))
);

// ==========================================
// INDIA ADDRESS SEARCH API - PHOTON PROXY
// ==========================================

app.get("/api/address/search", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();

    if (query.length < 3) {
      return res.json({ features: [] });
    }

    const params = new URLSearchParams({
      q: query,
      limit: "8",
      lang: "en",
      countrycode: "in",
      suggest_addresses: "true"
    });

    const response = await fetch(
      `https://photon.komoot.io/api/?${params.toString()}`,
      {
        headers: {
          Accept: "application/json"
        },
        signal: AbortSignal.timeout(10000)
      }
    );

    if (!response.ok) {
      throw new Error(`Photon API returned ${response.status}`);
    }

    const data = await response.json();

    // Only Indian results
    const features = (data.features || []).filter(feature => {
      const countryCode = String(
        feature.properties?.countrycode || ""
      ).toLowerCase();

      return countryCode === "in";
    });

    return res.json({ features });

  } catch (error) {
    console.error("Address search error:", error.message);

    return res.status(502).json({
      success: false,
      message: "Address search temporarily unavailable",
      features: []
    });
  }
});

// ==========================================
// CONNECT MONGODB BEFORE OTHER API REQUESTS
// ==========================================

app.use(async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(process.env.MONGO_URI);
    }

    next();
  } catch (error) {
    console.error("MongoDB connection error:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed"
    });
  }
});

// HEALTH CHECK
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "FORME MENS API is running",
    database: "Connected"
  });
});

// API ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/store-settings", storeRoutes);

// 404 HANDLER
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found"
  });
});

// ERROR HANDLER
app.use((error, req, res, next) => {
  console.error("Server error:", error);

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  res.status(error.status || 500).json({
    success: false,
    message: error.message || "Internal server error"
  });
});

// REQUIRED BY VERCEL
export default app;

// LOCAL DEVELOPMENT
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;

  app.listen(PORT, "0.0.0.0", async () => {
    try {
      await mongoose.connect(process.env.MONGO_URI);

      console.log("MongoDB Connected Successfully!");
      console.log(`FORME MENS API running on port ${PORT}`);
    } catch (error) {
      console.error("Database connection failed:", error.message);
    }
  });
}
