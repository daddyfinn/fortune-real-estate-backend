const mongoose = require("mongoose");

const investment401kSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    amount: {
      type: Number,
      required: true
    },

    plan: {
      type: String,
      enum: [
        "Starter Estate Plan",
        "Growth Estate Plan",
        "Institutional Estate Plan"
      ],
      required: true
    },

    roiRate: {
      type: Number,
      required: true
    },

    payoutFrequency: {
      type: String,
      enum: ["Monthly", "Quarterly", "Yearly"],
      default: "Monthly"
    },

    projectedReturn: {
      type: Number,
      default: 0
    },

    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending"
    },

    adminNote: {
      type: String,
      default: ""
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Investment401k", investment401kSchema);