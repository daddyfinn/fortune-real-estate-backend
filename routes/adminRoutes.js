const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();


// ======================
// ADMIN LOGIN
// ======================
router.post("/login", (req, res) => {
  const { email, password } = req.body;

  const ADMIN_EMAIL = "admin@test.com";
  const ADMIN_PASSWORD = "123456";

  if (email !== ADMIN_EMAIL || password !== ADMIN_PASSWORD) {
    return res.status(401).json({
      message: "Invalid admin login"
    });
  }

  const token = jwt.sign(
    {
      role: "admin",
      email
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "1d"
    }
  );

  res.json({
    message: "Admin login successful",
    token
  });
});


// ======================
// ADMIN AUTH
// ======================
function adminAuth(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      message: "Not authorized"
    });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    if (decoded.role !== "admin") {
      return res.status(403).json({
        message: "Admin only"
      });
    }

    req.admin = decoded;

    next();

  } catch (error) {
    return res.status(401).json({
      message: "Invalid token"
    });
  }
}


// ======================
// DASHBOARD STATS
// ======================
router.get("/stats", adminAuth, async (req, res) => {
  try {

    const userQuery = {
      role: { $ne: "admin" }
    };

    const totalUsers = await User.countDocuments(userQuery);

    const activeUsers = await User.countDocuments({
      ...userQuery,
      status: "Active"
    });

    const suspendedUsers = await User.countDocuments({
      ...userQuery,
      status: "Suspended"
    });

    const kycPending = await User.countDocuments({
      ...userQuery,
      kycStatus: "Pending"
    });

    const users = await User.find(userQuery);

    const totalInvestments = users.reduce((sum, user) => {
      return sum + Number(user.investment || 0);
    }, 0);

    const totalWalletBalance = users.reduce((sum, user) => {
      return sum + Number(user.walletBalance || 0);
    }, 0);

    res.json({
      totalUsers,
      activeUsers,
      suspendedUsers,
      kycPending,
      totalInvestments,
      totalWalletBalance
    });

  } catch (error) {

    res.status(500).json({
      message: "Could not load dashboard stats",
      error: error.message
    });

  }
});


// ======================
// GET USERS
// ======================
router.get("/users", adminAuth, async (req, res) => {
  try {

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;

    const search = req.query.search || "";
    const status = req.query.status || "All";

    const query = {
      role: { $ne: "admin" },

      $or: [
        {
          fullName: {
            $regex: search,
            $options: "i"
          }
        },

        {
          email: {
            $regex: search,
            $options: "i"
          }
        }
      ]
    };

    if (status !== "All") {
      query.status = status;
    }

    const total = await User.countDocuments(query);

    const users = await User.find(query)
      .select("-password")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      users,
      page,
      totalPages: Math.ceil(total / limit),
      total
    });

  } catch (error) {

    res.status(500).json({
      message: "Could not load users",
      error: error.message
    });

  }
});


// ======================
// GET SINGLE USER
// ======================
router.get("/users/:id", adminAuth, async (req, res) => {
  try {

    const user = await User.findById(req.params.id)
      .select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.json(user);

  } catch (error) {

    res.status(500).json({
      message: "Could not load user",
      error: error.message
    });

  }
});


// ======================
// UPDATE USER STATUS
// ======================
router.patch("/users/:id/status", adminAuth, async (req, res) => {
  try {

    const { status } = req.body;

    if (!["Active", "Suspended", "Pending"].includes(status)) {
      return res.status(400).json({
        message: "Invalid status"
      });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.json({
      message: `User status updated to ${status}`,
      user
    });

  } catch (error) {

    res.status(500).json({
      message: "Could not update user status",
      error: error.message
    });

  }
});


// ======================
// UPDATE KYC STATUS
// ======================
router.patch("/users/:id/kyc", adminAuth, async (req, res) => {
  try {

    const { kycStatus } = req.body;

    if (
      !["Pending", "Approved", "Rejected"]
      .includes(kycStatus)
    ) {
      return res.status(400).json({
        message: "Invalid KYC status"
      });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { kycStatus },
      { new: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.json({
      message: `KYC status updated to ${kycStatus}`,
      user
    });

  } catch (error) {

    res.status(500).json({
      message: "Could not update KYC status",
      error: error.message
    });

  }
});


// ======================
// MANUAL WALLET UPDATE
// ======================
router.patch("/users/:id/wallet", adminAuth, async (req, res) => {
  try {

    const { walletBalance } = req.body;

    if (
      walletBalance === undefined ||
      walletBalance === ""
    ) {
      return res.status(400).json({
        message: "Wallet balance is required"
      });
    }

    const amount = Number(walletBalance);

    if (Number.isNaN(amount) || amount < 0) {
      return res.status(400).json({
        message: "Enter a valid wallet balance"
      });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        walletBalance: amount
      },
      {
        new: true
      }
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.json({
      message: "Wallet balance updated successfully",
      user
    });

  } catch (error) {

    res.status(500).json({
      message: "Could not update wallet balance",
      error: error.message
    });

  }
});


// ======================
// DELETE USER
// ======================
router.delete("/users/:id", adminAuth, async (req, res) => {
  try {

    const user = await User.findByIdAndDelete(
      req.params.id
    );

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.json({
      message: "User deleted successfully"
    });

  } catch (error) {

    res.status(500).json({
      message: "Could not delete user",
      error: error.message
    });

  }
});


module.exports = router;