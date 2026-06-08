const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const User = require("../models/User");
const AuthCode = require("../models/AuthCode");
const sendAuthCode = require("../utils/sendAuthCode");

function createSixDigitCode() {
  return crypto.randomInt(100000, 999999).toString();
}

function cleanEmailAddress(email) {
  return email?.toLowerCase().trim();
}

async function createAndSendCode(email) {
  const code = createSixDigitCode();

  await AuthCode.deleteMany({ email });

  await AuthCode.create({
    email,
    code,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000)
  });

  console.log("AUTH CODE FOR", email, ":", code);

  await sendAuthCode(email, code);

  return code;
}

router.post("/register", async (req, res) => {
  try {
    const { fullName, name, email, password, role } = req.body;

    const realName = fullName || name;
    const cleanEmail = cleanEmailAddress(email);

    if (!realName || !cleanEmail || !password) {
      return res.status(400).json({
        message: "Name, email and password are required"
      });
    }

    const existingUser = await User.findOne({ email: cleanEmail });

    if (existingUser) {
      return res.status(400).json({
        message: "User already exists. Please login."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      fullName: realName,
      name: realName,
      email: cleanEmail,
      password: hashedPassword,
      role: role || "user"
    });

    return res.status(201).json({
      message: "Account created successfully. Please login.",
      user: {
        _id: user._id,
        id: user._id,
        fullName: user.fullName || user.name,
        name: user.name || user.fullName,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);
    return res.status(500).json({
      message: "Registration failed",
      error: error.message
    });
  }
});

router.post("/signin", async (req, res) => {
  try {
    const { email, password } = req.body;

    const cleanEmail = cleanEmailAddress(email);

    if (!cleanEmail || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    console.log("SIGNIN HIT:", cleanEmail);

    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password"
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid email or password"
      });
    }

    await createAndSendCode(cleanEmail);

    return res.status(200).json({
      message: "Authentication code sent to your email",
      requiresCode: true,
      email: cleanEmail
    });
  } catch (error) {
    console.error("SIGNIN ERROR:", error);
    return res.status(500).json({
      message: "Could not send authentication code",
      error: error.message
    });
  }
});

router.post("/send-code", async (req, res) => {
  try {
    const { email, password } = req.body;

    const cleanEmail = cleanEmailAddress(email);

    if (!cleanEmail || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password"
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid email or password"
      });
    }

    await createAndSendCode(cleanEmail);

    return res.status(200).json({
      message: "A new authentication code has been sent",
      requiresCode: true,
      email: cleanEmail
    });
  } catch (error) {
    console.error("SEND CODE ERROR:", error);
    return res.status(500).json({
      message: "Could not resend authentication code",
      error: error.message
    });
  }
});

router.post("/verify-code", async (req, res) => {
  try {
    const { email, code } = req.body;

    const cleanEmail = cleanEmailAddress(email);

    if (!cleanEmail || !code) {
      return res.status(400).json({
        message: "Email and code are required"
      });
    }

    const savedCode = await AuthCode.findOne({
      email: cleanEmail,
      code: code.trim()
    });

    if (!savedCode) {
      return res.status(400).json({
        message: "Invalid authentication code"
      });
    }

    if (savedCode.expiresAt < new Date()) {
      await AuthCode.deleteMany({ email: cleanEmail });

      return res.status(400).json({
        message: "Authentication code has expired"
      });
    }

    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET || "fallbacksecret",
      { expiresIn: "7d" }
    );

    await AuthCode.deleteMany({ email: cleanEmail });

    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        _id: user._id,
        id: user._id,
        fullName: user.fullName || user.name,
        name: user.name || user.fullName,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error("VERIFY CODE ERROR:", error);
    return res.status(500).json({
      message: "Could not verify authentication code",
      error: error.message
    });
  }
});

module.exports = router; 