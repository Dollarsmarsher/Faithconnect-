const express = require("express");
const multer = require("multer");
const path = require("path");
const crypto = require("crypto");
const mongoose = require("mongoose");
const cloudinary = require("cloudinary").v2;

const app = express();
const PORT = process.env.PORT || 3000;

const ADMIN_WHATSAPP = process.env.ADMIN_WHATSAPP || "254712345678";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "ChangeMeAdmin2026!";
const MONGODB_URI = process.env.MONGODB_URI;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err));

const commentSchema = new mongoose.Schema({
  author: { type: String, default: "Visitor" },
  text: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
});

const siteContentSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: "main" },
  foundingYear: { type: String, default: "2021" },
  historyText: {
    type: String,
    default:
      "Founded in 2021, FaithConnect began as a dedicated personal matchmaking desk built to help sincere singles move away from random, unverified dating apps and find genuine, marriage-minded partners. Over the years, our confidential review process has grown into a trusted bridge connecting serious applicants across borders with compatible, family-oriented partners who share their values and long-term vision.",
  },
  heroBgUrl: {
    type: String,
    default:
      "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=1400&q=80",
  },
  slides: {
    type: [
      {
        imageUrl: String,
        caption: String,
      },
    ],
    default: [
      {
        imageUrl:
          "https://images.unsplash.com/photo-1529634806980-85c3dd6d34ac?auto=format&fit=crop&w=1200&q=80",
        caption: "Building Genuine Cross-Cultural & Christian Marriages",
      },
      {
        imageUrl:
          "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=1200&q=80",
        caption: "Connecting Sincere Hearts Across America, Europe & Africa",
      },
    ],
  },
  successStories: {
    type: [
      {
        couple: String,
        badge: String,
        story: String,
        imageUrl: { type: String, default: "" },
        likes: { type: Number, default: 0 },
        comments: { type: [commentSchema], default: [] },
      },
    ],
    default: [
      {
        couple: "Grace M. (Nairobi) & David K. (UK)",
        badge: "Engaged",
        story:
          "Connected after a 2-week compatibility review. Both prioritized Christian faith and family life, meeting in person three months after their initial introduction.",
        imageUrl: "",
        likes: 12,
        comments: [],
      },
      {
        couple: "Esther W. (Mombasa) & Michael R. (USA)",
        badge: "Serious Relationship",
        story:
          "Matched based on shared values and age preference. Following guided video calls through our desk, they are planning their formal family introduction.",
        imageUrl: "",
        likes: 9,
        comments: [],
      },
      {
        couple: "Mercy N. (Nakuru) & Sarah L. (USA)",
        badge: "Connected",
        story:
          "Introduced after mutual profile approval. Both appreciated having a private, moderated first step before exchanging personal contact details.",
        imageUrl: "",
        likes: 7,
        comments: [],
      },
    ],
  },
});

const SiteContent = mongoose.model("SiteContent", siteContentSchema);

const memberSchema = new mongoose.Schema({
  id: { type: String, unique: true, required: true },
  accessPin: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  status: { type: String, default: "New" },
  adminNotes: { type: String, default: "" },
  profile: {
    fullName: String,
    age: String,
    countryCity: String,
    hasKids: String,
    kidsCount: String,
    hivStatus: String,
    religion: String,
    relationshipDesired: String,
    preferredAgeRange: String,
    occupation: String,
    whatsappNumber: String,
    currentLocation: String,
    photos: [String],
  },
  messages: [
    {
      sender: String,
      text: { type: String, default: "" },
      imageUrl: { type: String, default: "" },
      timestamp: { type: Date, default: Date.now },
    },
  ],
  matchSuggestions: [
    {
      details: String,
      timestamp: { type: Date, default: Date.now },
    },
  ],
});

const Member = mongoose.model("Member", memberSchema);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function uploadBufferToCloudinary(buffer, folder = "faithconnect_profiles") {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function requireAdmin(req, res, next) {
  const token = req.headers["x-admin-password"];
  if (!token || token !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Unauthorized: Owner access only." });
  }
  next();
}

async function getOrCreateSiteContent() {
  let doc = await SiteContent.findOne({ key: "main" });
  if (!doc) {
    doc = await SiteContent.create({ key: "main" });
  }
  return doc;
}

app.get("/api/site-content", async (req, res) => {
  try {
    const content = await getOrCreateSiteContent();
    res.json({
      foundingYear: content.foundingYear,
      historyText: content.historyText,
      heroBgUrl: content.heroBgUrl,
      slides: content.slides,
      successStories: content.successStories,
      adminWhatsapp: ADMIN_WHATSAPP,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load site content." });
  }
});

app.post("/api/stories/:index/like", async (req, res) => {
  try {
    const idx = parseInt(req.params.index, 10);
    const { action } = req.body;
    const content = await getOrCreateSiteContent();
    if (!content.successStories[idx]) {
      return res.status(404).json({ error: "Story not found." });
    }
    const current = content.successStories[idx].likes || 0;
    content.successStories[idx].likes =
      action === "unlike" ? Math.max(0, current - 1) : current + 1;
    await content.save();
    res.json({ ok: true, likes: content.successStories[idx].likes });
  } catch (err) {
    res.status(500).json({ error: "Failed to update like." });
  }
});

app.post("/api/stories/:index/comment", async (req, res) => {
  try {
    const idx = parseInt(req.params.index, 10);
    const { author, text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Comment cannot be empty." });
    }
    const content = await getOrCreateSiteContent();
    if (!content.successStories[idx]) {
      return res.status(404).json({ error: "Story not found." });
    }
    content.successStories[idx].comments.push({
      author: (author || "Visitor").trim().slice(0, 40),
      text: text.trim().slice(0, 400),
    });
    await content.save();
    res.json({ ok: true, comments: content.successStories[idx].comments });
  } catch (err) {
    res.status(500).json({ error: "Failed to post comment." });
  }
});

app.post(
  "/api/admin/stories/:index/photo",
  requireAdmin,
  upload.single("photo"),
  async (req, res) => {
    try {
      const idx = parseInt(req.params.index, 10);
      if (!req.file) return res.status(400).json({ error: "Please select a photo." });
      const content = await getOrCreateSiteContent();
      if (!content.successStories[idx]) {
        return res.status(404).json({ error: "Story not found." });
      }
      const imageUrl = await uploadBufferToCloudinary(
        req.file.buffer,
        "faithconnect_stories"
      );
      content.successStories[idx].imageUrl = imageUrl;
      await content.save();
      res.json({ ok: true, imageUrl });
    } catch (err) {
      res.status(500).json({ error: "Failed to upload story photo." });
    }
  }
);

app.post("/api/admin/site-content", requireAdmin, async (req, res) => {
  try {
    const { foundingYear, historyText, heroBgUrl, slides, successStories } = req.body;
    const content = await getOrCreateSiteContent();

    if (typeof foundingYear === "string") content.foundingYear = foundingYear.trim();
    if (typeof historyText === "string") content.historyText = historyText.trim();
    if (typeof heroBgUrl === "string" && heroBgUrl.trim()) content.heroBgUrl = heroBgUrl.trim();
    if (Array.isArray(slides)) content.slides = slides;
    if (Array.isArray(successStories)) {
      content.successStories = successStories.map((s, i) => ({
        couple: s.couple,
        badge: s.badge,
        story: s.story,
        imageUrl:
          s.imageUrl !== undefined
            ? s.imageUrl
            : (content.successStories[i] && content.successStories[i].imageUrl) || "",
        likes: (content.successStories[i] && content.successStories[i].likes) || 0,
        comments: (content.successStories[i] && content.successStories[i].comments) || [],
      }));
    }

    await content.save();
    res.json({ ok: true, content });
  } catch (err) {
    res.status(500).json({ error: "Failed to update site content." });
  }
});

app.post("/api/profiles", upload.array("photos", 3), async (req, res) => {
  try {
    if (!req.files || req.files.length !== 3) {
      return res.status(400).json({ error: "Please upload exactly 3 clear photos." });
    }

    const {
      fullName,
      age,
      countryCity,
      hasKids,
      kidsCount,
      hivStatus,
      religion,
      relationshipDesired,
      preferredAgeRange,
      occupation,
      whatsappNumber,
      currentLocation,
    } = req.body;

    if (!fullName || !age || !countryCity || !whatsappNumber || !currentLocation) {
      return res.status(400).json({ error: "Please complete all required fields." });
    }

    const photoUrls = await Promise.all(
      req.files.map((file) => uploadBufferToCloudinary(file.buffer, "faithconnect_profiles"))
    );

    const memberId = "FC-" + crypto.randomBytes(3).toString("hex").toUpperCase();
    const accessPin = crypto.randomInt(100000, 999999).toString();
    const kidsSummary = hasKids === "Yes" ? `Yes (${kidsCount || "1+"})` : "No";

    const inboxSummary =
      `💖 NEW FAITHCONNECT PROFILE\n` +
      `Member ID: ${memberId}\n` +
      `Full Name: ${fullName}\n` +
      `Age: ${age}\n` +
      `Country & City: ${countryCity}\n` +
      `Kids: ${kidsSummary}\n` +
      `HIV Status (Private): ${hivStatus}\n` +
      `Religion: ${religion}\n` +
      `Relationship Desired: ${relationshipDesired}\n` +
      `Preferred Age Range: ${preferredAgeRange}\n` +
      `Occupation: ${occupation}\n` +
      `WhatsApp Number: ${whatsappNumber}\n` +
      `Current Location: ${currentLocation}`;

    const newMember = await Member.create({
      id: memberId,
      accessPin,
      profile: {
        fullName,
        age,
        countryCity,
        hasKids,
        kidsCount: hasKids === "Yes" ? kidsCount : "0",
        hivStatus,
        religion,
        relationshipDesired,
        preferredAgeRange,
        occupation,
        whatsappNumber,
        currentLocation,
        photos: photoUrls,
      },
      messages: [
        { sender: "member", text: inboxSummary },
        {
          sender: "admin",
          text: "Thank you for submitting your profile! Our matchmaking desk has received your details and 3 photos privately. You can chat with us right here anytime.",
        },
      ],
    });

    res.json({
      ok: true,
      memberId,
      accessPin,
      member: {
        id: newMember.id,
        status: newMember.status,
        profile: newMember.profile,
        messages: newMember.messages,
        matchSuggestions: newMember.matchSuggestions,
      },
    });
  } catch (err) {
    console.error("Profile submission error:", err);
    res.status(500).json({ error: "Failed to save profile. Please try again." });
  }
});

app.post("/api/member/login", async (req, res) => {
  try {
    const { memberId, accessPin } = req.body;
    const member = await Member.findOne({
      id: String(memberId).trim().toUpperCase(),
      accessPin: String(accessPin).trim(),
    });
    if (!member) return res.status(401).json({ error: "Invalid Member ID or PIN." });

    res.json({
      id: member.id,
      status: member.status,
      profile: member.profile,
      messages: member.messages,
      matchSuggestions: member.matchSuggestions,
    });
  } catch (err) {
    res.status(500).json({ error: "Login error." });
  }
});

app.post("/api/member/message", async (req, res) => {
  try {
    const { memberId, accessPin, text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ error: "Message cannot be empty." });

    const member = await Member.findOne({
      id: String(memberId).trim().toUpperCase(),
      accessPin: String(accessPin).trim(),
    });
    if (!member) return res.status(401).json({ error: "Unauthorized." });

    member.messages.push({ sender: "member", text: text.trim() });
    await member.save();
    res.json({ ok: true, messages: member.messages });
  } catch (err) {
    res.status(500).json({ error: "Could not send message." });
  }
});

app.post("/api/member/message-photo", upload.single("photo"), async (req, res) => {
  try {
    const { memberId, accessPin, text } = req.body;
    if (!req.file) return res.status(400).json({ error: "No photo selected." });

    const member = await Member.findOne({
      id: String(memberId).trim().toUpperCase(),
      accessPin: String(accessPin).trim(),
    });
    if (!member) return res.status(401).json({ error: "Unauthorized." });

    const imageUrl = await uploadBufferToCloudinary(req.file.buffer, "faithconnect_chat");
    member.messages.push({
      sender: "member",
      text: (text || "").trim(),
      imageUrl,
    });
    await member.save();
    res.json({ ok: true, messages: member.messages });
  } catch (err) {
    res.status(500).json({ error: "Could not send photo." });
  }
});

app.get("/api/admin/members", requireAdmin, async (req, res) => {
  try {
    const members = await Member.find().sort({ createdAt: -1 });
    const siteContent = await getOrCreateSiteContent();
    res.json({ members, siteContent });
  } catch (err) {
    res.status(500).json({ error: "Could not load members." });
  }
});

app.post(
  "/api/admin/members/:id/message-photo",
  requireAdmin,
  upload.single("photo"),
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No photo selected." });
      const member = await Member.findOne({ id: req.params.id });
      if (!member) return res.status(404).json({ error: "Member not found." });

      const imageUrl = await uploadBufferToCloudinary(req.file.buffer, "faithconnect_chat");
      member.messages.push({
        sender: "admin",
        text: (req.body.text || "").trim(),
        imageUrl,
      });
      await member.save();
      res.json({ ok: true, messages: member.messages });
    } catch (err) {
      res.status(500).json({ error: "Could not send photo." });
    }
  }
);

app.post("/api/admin/members/:id/reset-pin", requireAdmin, async (req, res) => {
  try {
    const member = await Member.findOne({ id: req.params.id });
    if (!member) return res.status(404).json({ error: "Member not found." });

    const newPin = crypto.randomInt(100000, 999999).toString();
    member.accessPin = newPin;
    await member.save();

    res.json({ ok: true, memberId: member.id, accessPin: newPin });
  } catch (err) {
    res.status(500).json({ error: "Failed to reset PIN." });
  }
});

app.post("/api/admin/members/:id/update", requireAdmin, async (req, res) => {
  try {
    const { status, adminNotes, replyText, matchSuggestion } = req.body;
    const member = await Member.findOne({ id: req.params.id });
    if (!member) return res.status(404).json({ error: "Member not found." });

    if (status) member.status = status;
    if (typeof adminNotes === "string") member.adminNotes = adminNotes;
    if (replyText && replyText.trim()) {
      member.messages.push({ sender: "admin", text: replyText.trim() });
    }
    if (matchSuggestion && matchSuggestion.trim()) {
      member.matchSuggestions.push({ details: matchSuggestion.trim() });
    }

    await member.save();
    res.json({ ok: true, member, messages: member.messages });
  } catch (err) {
    res.status(500).json({ error: "Failed to update member." });
  }
});

app.listen(PORT, () => {
  console.log(`FaithConnect running on port ${PORT}`);
});
