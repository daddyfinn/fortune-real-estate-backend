const mongoose = require("mongoose");

const depositSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    coin: {
      type: String,
      default: "ETH"
    },

    amountExpected: {
      type: Number,
      required: true
    },

    amountReceived: {
      type: Number,
      default: 0
    },

    companyWallet: {
      type: String,
      required: true
    },

    txHash: {
      type: String,
      default: null
    },

    confirmations: {
      type: Number,
      default: 0
    },

    status: {
      type: String,
      enum: ["pending", "detected", "confirmed", "failed"],
      default: "pending"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Deposit", depositSchema);