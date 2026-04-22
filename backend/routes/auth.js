const express = require("express");
const router  = express.Router();

// Login
router.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (
    username === process.env.LOGIN_USERNAME &&
    password === process.env.LOGIN_PASSWORD
  ) {
    req.session.loggedIn = true;
    return res.json({ success: true });
  }
  res.status(401).json({ error: "Invalid credentials" });
});

// Logout
router.post("/logout", (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Check if session is still active
router.get("/check", (req, res) => {
  res.json({ loggedIn: !!req.session.loggedIn });
});

module.exports = router;