const express    = require("express");
const multer     = require("multer");
const axios      = require("axios");
const fs         = require("fs");
const cloudinary = require("cloudinary").v2;
const router     = express.Router();
const upload     = multer({ dest: "uploads/" });

const MOCK = process.env.MOCK_MODE === "true";
const BASE = "https://wasenderapi.com/api";

// ── Configure Cloudinary ──
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function getHeaders() {
  return {
    Authorization:  `Bearer ${process.env.WASENDER_API_KEY}`,
    "Content-Type": "application/json",
  };
}

const delay = ms => new Promise(r => setTimeout(r, ms));

// ── Upload file to Cloudinary (images + videos) ──
async function uploadToCloud(filePath, mimetype) {
  const resourceType = mimetype.startsWith("video/") ? "video" : "image";
  const result = await cloudinary.uploader.upload(filePath, {
    resource_type: resourceType,
    folder: "blastcast",
  });
  return result.secure_url;
}

// ── Send one message to one recipient ──
async function sendToRecipient({ to, message, sendMode, uploadedMedia }) {
  if (sendMode === "text") {
    // Mode 1: text only
    await axios.post(
      `${BASE}/send-message`,
      { to, text: message },
      { headers: getHeaders() }
    );

  } else if (sendMode === "image-caption") {
    // Mode 2: single image + caption in one message
    const media     = uploadedMedia[0];
    console.log("image-caption media:", JSON.stringify(media));
    const payload = { to };
    if (media && media.url) {        // ← must be media
    if (media.isImage) payload.imageUrl = media.url;
    if (media.isVideo) payload.videoUrl = media.url;
    if (message && message.trim()) payload.text = message.trim();
  } else if (message && message.trim()) {
    payload.text = message.trim();
  }
    await axios.post(`${BASE}/send-message`, payload, { headers: getHeaders() });

  } else if (sendMode === "bulk") {
    // Mode 3: text first (if any), then each file separately
    if (message && message.trim()) {
      await axios.post(
        `${BASE}/send-message`,
        { to, text: message.trim() },
        { headers: getHeaders() }
      );
      await delay(1000);
    }
    for (const media of uploadedMedia) {
      if (!media.url) continue;
      const payload = { to };
      if (media.isImage) payload.imageUrl = media.url;
      if (media.isVideo) payload.videoUrl = media.url;
      await axios.post(`${BASE}/send-message`, payload, { headers: getHeaders() });
      await delay(1000);
    }
  }
}

router.post("/", upload.array("media", 10), async (req, res) => {
  const { message, groups, numbers, sendMode } = req.body;
  const groupList  = JSON.parse(groups  || "[]");
  const numberList = JSON.parse(numbers || "[]");
  const files      = req.files || [];
  const results    = [];

  // ── Mock mode ──
  if (MOCK) {
    for (const id of groupList) {
      await delay(300);
      results.push({ id, type: "group", status: "sent" });
    }
    for (const num of numberList) {
      await delay(300);
      results.push({ id: num, type: "number", status: "sent" });
    }
    files.forEach(f => { if (fs.existsSync(f.path)) fs.unlinkSync(f.path); });
    return res.json({ results });
  }

  // ── Upload all media to Cloudinary first (once, URLs reused across all recipients) ──
  const uploadedMedia = [];
  for (const file of files) {
    try {
      const url = await uploadToCloud(file.path, file.mimetype);
      console.log(`Cloudinary upload OK: ${url}`);
      uploadedMedia.push({
        url,
        isImage: file.mimetype.startsWith("image/"),
        isVideo: file.mimetype.startsWith("video/"),
      });
    } catch (err) {
      console.error(`Cloudinary upload failed for ${file.originalname}:`, err.message);
      uploadedMedia.push({
        url:     null,
        isImage: file.mimetype.startsWith("image/"),
        isVideo: file.mimetype.startsWith("video/"),
      });
    } finally {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    }
  }

  // ── Send to groups first ──
  for (const groupId of groupList) {
    try {
      await sendToRecipient({ to: groupId, message, sendMode, uploadedMedia });
      results.push({ id: groupId, type: "group", status: "sent" });
    } catch (err) {
      console.error(`Group failed ${groupId}:`, err.response?.data || err.message);
      results.push({ id: groupId, type: "group", status: "failed", error: err.response?.data || err.message });
    }
    await delay(1500);
  }

  // ── Then send to phone numbers ──
  for (const number of numberList) {
    try {
      await sendToRecipient({ to: number, message, sendMode, uploadedMedia });
      results.push({ id: number, type: "number", status: "sent" });
    } catch (err) {
      console.error(`Number failed ${number}:`, err.response?.data || err.message);
      results.push({ id: number, type: "number", status: "failed", error: err.response?.data || err.message });
    }
    await delay(1500);
  }

  res.json({ results });
});

module.exports = router;