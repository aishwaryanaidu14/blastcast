require("dotenv").config();
const express  = require("express");
const session  = require("express-session");
const cors     = require("cors");
const path     = require("path");

const authRouter      = require("./routes/auth");
const whatsappRouter  = require("./routes/whatsapp");
const broadcastRouter = require("./routes/broadcast");
const requireAuth     = require("./middleware/requireAuth");

const app = express();

// ── Serve frontend statically ──
app.use(express.static(path.join(__dirname, "../frontend")));

// ── CORS — only needed if calling from a different origin ──
app.use(cors({
  origin: "http://localhost:3000",
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24, // 24 hrs
    sameSite: "lax",
    secure: false,                // must be false for http localhost
  },
}));

// Public
app.use("/auth", authRouter);

// Protected
app.use("/whatsapp",  requireAuth, whatsappRouter);
app.use("/broadcast", requireAuth, broadcastRouter);

app.listen(process.env.PORT, () => {
  console.log(`Blastcast backend running on port ${process.env.PORT}`);
  console.log(`Mock mode: ${process.env.MOCK_MODE}`);
  console.log(`Open: http://localhost:${process.env.PORT}`);
});