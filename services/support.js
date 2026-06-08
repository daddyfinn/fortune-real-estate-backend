const express = require("express");
const router = express.Router();

const SupportMessage = require("../models/SupportMessage");
const authMiddleware = require("../middleware/authMiddleware");

// GET my support messages
router.get("/messages", authMiddleware, async (req, res) => {
  try {
    const messages = await SupportMessage.find({
      userId: req.user.id
    }).sort({ createdAt: 1 });

    res.json({
      success: true,
      messages
    });
  } catch (error) {
    console.error("Fetch support messages error:", error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// SEND support message
router.post("/messages", authMiddleware, async (req, res) => {
  try {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Message is required"
      });
    }

    const supportMessage = await SupportMessage.create({
      userId: req.user.id,
      sender: "user",
      message
    });

    res.status(201).json({
      success: true,
      supportMessage
    });
  } catch (error) {
    console.error("Send support message error:", error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;