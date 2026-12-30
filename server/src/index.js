import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import tripRoutes from "./routes/trips.js";
import staysRoutes from "./routes/stays.js";
import planRoutes from "./routes/plan.js";
import geocodeRoutes from "./routes/geocode.js";
import safetyRoutes from "./routes/safety.js";
import townsRoutes from "./routes/towns.js";
import documentRoutes from "./routes/documents.js";
import destinationRoutes from "./routes/destinations.js";

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  const dbStatus =
    mongoose.connection.readyState === 1 ? "connected" : "disconnected";

  res.json({
    status: "ok",
    service: "hellocity-server",
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/stays", staysRoutes);
app.use("/api/plan", planRoutes);
app.use("/api/geocode", geocodeRoutes);
app.use("/api/safety", safetyRoutes);
app.use("/api/towns", townsRoutes);
app.use("/api/trip-documents", documentRoutes);
app.use("/api/destinations", destinationRoutes);

async function startServer() {
  if (!MONGODB_URI) {
    console.error("Missing MONGODB_URI in environment variables.");
    process.exit(1);
  }
  if (!process.env.JWT_SECRET) {
    console.error("Missing JWT_SECRET in environment variables.");
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGODB_URI);
    console.log("Connected to MongoDB");
  } catch (err) {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
