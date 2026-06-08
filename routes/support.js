const express = require("express");
const router = express.Router();
const SupportMessage = require("../models/SupportMessage");
const authMiddleware = require("../middleware/authMiddleware");

// Get user messages
router.get("/:userId", authMiddleware, async (req, res) => {
  try {
    const messages = await SupportMessage.find({
      userId: req.params.userId
    }).sort({ createdAt: 1 });

    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: "Failed to load messages" });
  }
});

// Save new user message
router.post("/", authMiddleware, async (req, res) => {
  try {
    const { message } = req.body;

    const newMessage = await SupportMessage.create({
      userId: req.user.id,
      sender: "user",
      message
    });

    res.status(201).json(newMessage);
  } catch (err) {
    res.status(500).json({ message: "Failed to save message" });
  }
});

module.exports = router;