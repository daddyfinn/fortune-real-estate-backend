const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const User = require("../models/User");

function getTier(amount) {
  if (amount >= 5000 && amount <= 50000) {
    return { name: "Starter Estate Plan", roi: 10 };
  }

  if (amount >= 90000 && amount <= 1000000) {
    return { name: "Growth Estate Plan", roi: 30 };
  }

  if (amount >= 1000000 && amount <= 10000000) {
    return { name: "Institutional Estate Plan", roi: 50 };
  }

  return null;
}

function hasRealPendingReview(user) {
  return (
    user.pending401kReview &&
    user.pending401kReview.status === "pending" &&
    Number(user.pending401kReview.amount || 0) > 0
  );
}

router.post("/create", authMiddleware, async (req, res) => {
  try {
    const { amount, payoutFrequency, stakingDuration, fundSource } = req.body;

    const investmentAmount = Number(amount);

    if (!investmentAmount || investmentAmount <= 0) {
      return res.status(400).json({ message: "Invalid amount" });
    }

    const tier = getTier(investmentAmount);

    if (!tier) {
      return res.status(400).json({ message: "Invalid investment tier" });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (hasRealPendingReview(user)) {
      return res.status(400).json({
        message: "You already have a pending review"
      });
    }

    const walletBalance = Number(user.walletBalance || 0);

    if (investmentAmount > walletBalance) {
      return res.status(400).json({
        message: "Insufficient wallet balance"
      });
    }

    user.walletBalance = walletBalance - investmentAmount;
    user.reviewHoldBalance = Number(user.reviewHoldBalance || 0) + investmentAmount;

    user.pending401kReview = {
      amount: investmentAmount,
      plan: tier.name,
      roi: tier.roi,
      payoutFrequency,
      stakingDuration,
      fundSource,
      status: "pending",
      submittedAt: new Date()
    };

    await user.save();

    console.log("401k review saved:", user.email, user.pending401kReview);

    return res.status(201).json({
      message: "401(k) investment review submitted successfully",
      review: user.pending401kReview
    });

  } catch (error) {
    console.error("CREATE 401K ERROR:", error);

    return res.status(500).json({
      message: "Could not create 401(k) investment",
      error: error.message
    });
  }
});

router.get("/all", authMiddleware, async (req, res) => {
  try {
    const users = await User.find({});

    const reviews = users
      .filter(user =>
        user.pending401kReview &&
        Number(user.pending401kReview.amount || 0) > 0
      )
      .map(user => ({
        userId: user._id,
        fullName: user.fullName || "Unnamed User",
        email: user.email || "No email",
        walletBalance: Number(user.walletBalance || 0),
        reviewHoldBalance: Number(user.reviewHoldBalance || 0),
        active401kBalance: Number(user.active401kBalance || 0),
        review: {
          amount: Number(user.pending401kReview.amount || 0),
          plan: user.pending401kReview.plan || "Unknown Plan",
          roi: Number(user.pending401kReview.roi || 0),
          payoutFrequency: user.pending401kReview.payoutFrequency || "-",
          stakingDuration: user.pending401kReview.stakingDuration || "-",
          fundSource: user.pending401kReview.fundSource || "-",
          status: user.pending401kReview.status || "pending",
          submittedAt: user.pending401kReview.submittedAt,
          approvedAt: user.pending401kReview.approvedAt,
          rejectedAt: user.pending401kReview.rejectedAt
        }
      }));

    console.log("401k reviews found:", reviews.length);

    return res.json({ reviews });

  } catch (error) {
    console.error("GET ALL 401K ERROR:", error);

    return res.status(500).json({
      message: "Could not load reviews",
      error: error.message
    });
  }
});

router.post("/approve/:userId", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!hasRealPendingReview(user)) {
      return res.status(400).json({ message: "No pending review" });
    }

    const amount = Number(user.pending401kReview.amount || 0);

    user.reviewHoldBalance = Math.max(Number(user.reviewHoldBalance || 0) - amount, 0);
    user.active401kBalance = Number(user.active401kBalance || 0) + amount;

    user.pending401kReview.status = "approved";
    user.pending401kReview.approvedAt = new Date();

    await user.save();

    return res.json({ message: "401(k) investment approved" });

  } catch (error) {
    console.error("APPROVE ERROR:", error);

    return res.status(500).json({
      message: "Approval failed",
      error: error.message
    });
  }
});

router.post("/reject/:userId", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!hasRealPendingReview(user)) {
      return res.status(400).json({ message: "No pending review" });
    }

    const amount = Number(user.pending401kReview.amount || 0);

    user.reviewHoldBalance = Math.max(Number(user.reviewHoldBalance || 0) - amount, 0);
    user.walletBalance = Number(user.walletBalance || 0) + amount;

    user.pending401kReview.status = "rejected";
    user.pending401kReview.rejectedAt = new Date();

    await user.save();

    return res.json({
      message: "401(k) investment rejected and refunded"
    });

  } catch (error) {
    console.error("REJECT ERROR:", error);

    return res.status(500).json({
      message: "Reject failed",
      error: error.message
    });
  }
});

module.exports = router;