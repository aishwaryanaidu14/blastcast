const express = require("express");
const axios   = require("axios");
const router  = express.Router();

const MOCK    = process.env.MOCK_MODE === "true";
const BASE    = "https://wasenderapi.com/api";

// headers built fresh each request so .env changes are picked up
function getHeaders() {
  return {
    Authorization:  `Bearer ${process.env.WASENDER_API_KEY}`,
    "Content-Type": "application/json",
  };
}

// ── Connection status ──
router.get("/status", async (req, res) => {
  if (MOCK) return res.json({ status: "connected" });
  try {
    const r = await axios.get(`${BASE}/status`, { headers: getHeaders() });
    res.json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message, detail: e.response?.data });
  }
});

// ── Fetch all groups ──
router.get("/groups", async (req, res) => {
  if (MOCK) { /* ... */ }
  try {
    const r = await axios.get(`${BASE}/groups`, {
      headers: getHeaders(),
      params: { limit: 1000 },   // ← request up to 1000 groups
    });
    const groups = r.data?.data || r.data;
    res.json(Array.isArray(groups) ? groups : []);
  } catch (e) {
    console.error("WASender /groups error:", e.response?.data || e.message);
    res.status(500).json({ error: e.message, detail: e.response?.data });
  }
});

module.exports = router;
