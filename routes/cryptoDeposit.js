console.log("Deposit routes loaded ✅");

const express = require("express");
const router = express.Router();

const Deposit = require("../models/cryptoDeposit");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");

// ✅ CREATE DEPOSIT
router.post("/create", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { amountExpected } = req.body;

    if (!amountExpected) {
      return res.status(400).json({
        success: false,
        message: "amountExpected is required"
      });
    }

    const deposit = await Deposit.create({
      userId,
      amountExpected: Number(amountExpected),
      companyWallet: process.env.COMPANY_ETH_ADDRESS,
      status: "pending"
    });

    res.json({
      success: true,
      deposit,
      payTo: process.env.COMPANY_ETH_ADDRESS
    });

  } catch (error) {
    console.error("Create deposit error:", error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ SUBMIT TX HASH AND AUTOMATICALLY CREDIT WALLET
router.post("/submit-hash", authMiddleware, async (req, res) => {
  try {
    const { depositId, txHash } = req.body;

    if (!depositId || !txHash) {
      return res.status(400).json({
        success: false,
        message: "depositId and txHash are required"
      });
    }

    const deposit = await Deposit.findOne({
      _id: depositId,
      userId: req.user.id
    });

    if (!deposit) {
      return res.status(404).json({
        success: false,
        message: "Deposit not found or not yours"
      });
    }

    if (deposit.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This deposit has already been submitted or credited"
      });
    }

    deposit.txHash = txHash;
    deposit.status = "detected";
    await deposit.save();

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        $inc: {
          walletBalance: Number(deposit.amountExpected)
        }
      },
      { new: true }
    ).select("-password");

    res.json({
      success: true,
      message: "Deposit detected and wallet credited successfully",
      deposit,
      user
    });

  } catch (error) {
    console.error("Submit hash error:", error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ CHECK STATUS
router.get("/:id/status", authMiddleware, async (req, res) => {
  try {
    const deposit = await Deposit.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!deposit) {
      return res.status(404).json({
        success: false,
        message: "Deposit not found"
      });
    }

    res.json({
      success: true,
      deposit
    });

  } catch (error) {
    console.error("Check status error:", error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;