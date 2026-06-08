const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },

    walletBalance: {
      type: Number,
      default: 0
    },

    reviewHoldBalance: {
      type: Number,
      default: 0
    },

    active401kBalance: {
      type: Number,
      default: 0
    },

    totalPortfolioValue: {
      type: Number,
      default: 0
    },

    activeProperties: {
      type: Number,
      default: 0
    },

    projectedROI: {
      type: Number,
      default: 0
    },

    investment: {
      type: Number,
      default: 0
    },

    pending401kReview: {

      amount: {
        type: Number,
        default: 0
      },

      plan: {
        type: String,
        default: ""
      },

      roi: {
        type: Number,
        default: 0
      },

      payoutFrequency: {
        type: String,
        default: ""
      },

      stakingDuration: {
        type: String,
        default: ""
      },

      fundSource: {
        type: String,
        default: ""
      },

      status: {
        type: String,
        enum: [
          "pending",
          "approved",
          "rejected"
        ],
        default: "pending"
      },

      submittedAt: {
        type: Date
      },

      approvedAt: {
        type: Date
      },

      rejectedAt: {
        type: Date
      }

    },

    status: {
      type: String,
      enum: ["Active", "Suspended", "Pending"],
      default: "Active"
    },

    kycStatus: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending"
    },

    role: {
      type: String,
      enum: ["user", "admin", "investor", "agent"],
      default: "user"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("User", userSchema);