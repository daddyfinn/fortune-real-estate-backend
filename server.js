require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { ethers } = require("ethers");
const http = require("http");
const { Server } = require("socket.io");

const authRoutes = require("./routes/auth");
const propertyRoutes = require("./routes/properties");
const depositRoutes = require("./routes/cryptoDeposit");
const supportRoutes = require("./routes/support");
const adminRoutes = require("./routes/adminRoutes");
const investment401kRoutes = require("./routes/investment401k");

const watchDeposits = require("./services/cryptoDepositWatcher");
const authMiddleware = require("./middleware/authMiddleware");

const SupportMessage = require("./models/SupportMessage");
const User = require("./models/User");

const app = express();
const server = http.createServer(app);

const allowedOrigins = [
  "https://fortunerealestatellc.netlify.app",
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  "http://127.0.0.1:15000",
  "http://localhost:15000"
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));

app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
  }
});

app.set("io", io);

const provider = new ethers.JsonRpcProvider(process.env.ETH_RPC_URL);

async function testNetwork() {
  try {
    const network = await provider.getNetwork();
    console.log("Connected to blockchain:", network.name);
  } catch (err) {
    console.error("Blockchain connection error:", err.message);
  }
}

testNetwork();

app.get("/", (req, res) => {
  res.send("Fortune Real Estate backend is working 🚀");
});

app.use("/api/auth", authRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/deposits", depositRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/401k", investment401kRoutes);

app.get("/api/profile", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({
      message: "Profile loaded successfully",
      user
    });
  } catch (error) {
    res.status(500).json({
      message: "Could not load profile",
      error: error.message
    });
  }
});

io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);

  socket.on("joinSupport", (userId) => {
    if (!userId) return;
    socket.join(`support_${userId}`);
  });

  socket.on("adminJoin", (userId) => {
    if (!userId) return;
    socket.join(`support_${userId}`);
  });

  socket.on("join_support_admin", () => {
    socket.join("support_admin");
  });

  socket.on("sendSupportMessage", async (data) => {
    try {
      const { userId, message, sender } = data;

      if (!userId || !message || !message.trim()) return;

      const savedMessage = await SupportMessage.create({
        userId,
        sender: sender || "user",
        message: message.trim()
      });

      io.to(`support_${userId}`).emit("receiveSupportMessage", savedMessage);
      io.to("support_admin").emit("receiveSupportMessage", savedMessage);
    } catch (error) {
      console.error("Socket support message error:", error.message);
    }
  });

  socket.on("typing", (data) => {
    const { userId, sender } = data;
    if (!userId) return;

    socket.to(`support_${userId}`).emit("typing", {
      userId,
      sender
    });
  });

  socket.on("stopTyping", (data) => {
    const { userId, sender } = data;
    if (!userId) return;

    socket.to(`support_${userId}`).emit("stopTyping", {
      userId,
      sender
    });
  });

  socket.on("disconnect", () => {
    console.log("Socket disconnected:", socket.id);
  });
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected ✅");

    if (typeof watchDeposits === "function") {
      watchDeposits();
    }
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
  });

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});