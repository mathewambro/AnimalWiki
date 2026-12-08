import express from "express";
import dotenv from "dotenv";
import pg from "pg";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const { Pool } = pg;
const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || "development_secret_change_me";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

if (!process.env.DATABASE_URL) {
  console.error("Please add DATABASE_URL to your .env file.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

async function setupDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(40) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS animals (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name VARCHAR(100) NOT NULL,
      species VARCHAR(120) NOT NULL,
      habitat VARCHAR(120) NOT NULL,
      diet VARCHAR(120) NOT NULL,
      description TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log("Database tables are ready.");
}

function makeToken(user) {
  return jwt.sign({ id: user.id, username: user.username }, SECRET, { expiresIn: "12h" });
}

function requireLogin(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Please log in first." });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }
}

// Create an account
app.post("/api/auth/register", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || username.trim().length < 3 || !password || password.length < 6) {
      return res.status(400).json({ error: "Username needs 3 characters and password needs 6." });
    }
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username",
      [username.trim(), hash]
    );
    res.status(201).json({ token: makeToken(result.rows[0]), user: result.rows[0] });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "That username is already taken." });
    console.error(error);
    res.status(500).json({ error: "Could not create account." });
  }
});

// Log in
app.post("/api/auth/login", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, username, password_hash FROM users WHERE username = $1",
      [req.body.username || ""]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(req.body.password || "", user.password_hash))) {
      return res.status(401).json({ error: "Incorrect username or password." });
    }
    res.json({ token: makeToken(user), user: { id: user.id, username: user.username } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not log in." });
  }
});

app.get("/api/auth/me", requireLogin, (req, res) => res.json({ user: req.user }));

// GET: read the current user's animal entries
app.get("/api/animals", requireLogin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, species, habitat, diet, description, created_at
       FROM animals WHERE user_id = $1 ORDER BY name`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load animals." });
  }
});

// POST: create an animal entry
app.post("/api/animals", requireLogin, async (req, res) => {
  try {
    const { name, species, habitat, diet, description } = req.body;
    if (![name, species, habitat, diet, description].every(value => typeof value === "string" && value.trim())) {
      return res.status(400).json({ error: "Please complete every animal field." });
    }
    const result = await pool.query(
      `INSERT INTO animals (user_id, name, species, habitat, diet, description)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, species, habitat, diet, description`,
      [req.user.id, name.trim(), species.trim(), habitat.trim(), diet.trim(), description.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not add animal." });
  }
});

// PUT: update an animal entry
app.put("/api/animals/:id", requireLogin, async (req, res) => {
  try {
    const { name, species, habitat, diet, description } = req.body;
    if (![name, species, habitat, diet, description].every(value => typeof value === "string" && value.trim())) {
      return res.status(400).json({ error: "Please complete every animal field." });
    }
    const result = await pool.query(
      `UPDATE animals SET name=$1, species=$2, habitat=$3, diet=$4, description=$5
       WHERE id=$6 AND user_id=$7
       RETURNING id, name, species, habitat, diet, description`,
      [name.trim(), species.trim(), habitat.trim(), diet.trim(), description.trim(), req.params.id, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: "Animal not found." });
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not update animal." });
  }
});

// DELETE: remove an animal entry
app.delete("/api/animals/:id", requireLogin, async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM animals WHERE id=$1 AND user_id=$2 RETURNING id",
      [req.params.id, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: "Animal not found." });
    res.json({ message: "Animal deleted." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not delete animal." });
  }
});

// External API: search Wikipedia for an animal summary
app.get("/api/wiki/:animal", requireLogin, async (req, res) => {
  try {
    const title = encodeURIComponent(req.params.animal.replaceAll(" ", "_"));
    const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`);
    if (response.status === 404) return res.status(404).json({ error: "No Wikipedia article found for that animal." });
    if (!response.ok) return res.status(502).json({ error: "Wikipedia is temporarily unavailable." });
    const data = await response.json();
    if (data.type === "disambiguation" || !data.extract) {
      return res.status(404).json({ error: "Please try a more specific animal name." });
    }
    res.json({
      title: data.title,
      description: data.description || "",
      extract: data.extract,
      image: data.thumbnail?.source || null,
      article: data.content_urls?.desktop?.page || null
    });
  } catch (error) {
    console.error(error);
    res.status(502).json({ error: "Could not contact Wikipedia." });
  }
});

app.get("/api/health", (req, res) => res.json({ status: "ok", app: "AnimalWiki" }));

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

setupDatabase()
  .then(() => app.listen(PORT, () => console.log(`AnimalWiki running on port ${PORT}`)))
  .catch(error => {
    console.error("Database setup failed:", error);
    process.exit(1);
  });
