const { ethers } = require("ethers");
const cron = require("node-cron");
const Deposit = require("../models/cryptoDeposit");
const User = require("../models/User");

const provider = new ethers.JsonRpcProvider(process.env.ETH_RPC_URL);

const USDT_ABI = [
  "event Transfer(address indexed from, address indexed to, uint256 value)"
];

const usdtInterface = new ethers.Interface(USDT_ABI);

async function checkDeposit(deposit) {
  try {
    if (!deposit.txHash) return;

    if (deposit.status === "confirmed") return;

    if (!process.env.COMPANY_ETH_ADDRESS) {
      console.error("COMPANY_ETH_ADDRESS is missing in .env");
      return;
    }

    const receipt = await provider.getTransactionReceipt(deposit.txHash);
    if (!receipt) return;

    const latestBlock = await provider.getBlockNumber();
    const confirmations = latestBlock - receipt.blockNumber + 1;

    deposit.confirmations = confirmations;

    if (confirmations < 3) {
      await deposit.save();
      return;
    }

    if (deposit.coin === "ETH") {
      const tx = await provider.getTransaction(deposit.txHash);

      if (
        !tx ||
        !tx.to ||
        tx.toLowerCase?.() === undefined ||
        tx.to.toLowerCase() !== process.env.COMPANY_ETH_ADDRESS.toLowerCase()
      ) {
        deposit.status = "rejected";
        await deposit.save();
        return;
      }

      const amount = Number(ethers.formatEther(tx.value));

      deposit.amountReceived = amount;
      deposit.status = "confirmed";
      await deposit.save();

      await User.findByIdAndUpdate(deposit.userId, {
        $inc: { walletBalance: amount }
      });

      console.log(`ETH deposit confirmed: ${amount}`);
      return;
    }

    if (deposit.coin === "USDT") {
      if (!process.env.USDT_CONTRACT) {
        console.error("USDT_CONTRACT is missing in .env");
        return;
      }

      let amount = 0;
      let validTransfer = false;

      for (const log of receipt.logs) {
        try {
          if (
            log.address.toLowerCase() !==
            process.env.USDT_CONTRACT.toLowerCase()
          ) {
            continue;
          }

          const parsed = usdtInterface.parseLog(log);

          if (
            parsed.name === "Transfer" &&
            parsed.args.to.toLowerCase() ===
              process.env.COMPANY_ETH_ADDRESS.toLowerCase()
          ) {
            amount = Number(ethers.formatUnits(parsed.args.value, 6));
            validTransfer = true;
          }
        } catch (err) {
          continue;
        }
      }

      if (!validTransfer) {
        deposit.status = "rejected";
        await deposit.save();
        return;
      }

      deposit.amountReceived = amount;
      deposit.status = "confirmed";
      await deposit.save();

      await User.findByIdAndUpdate(deposit.userId, {
        $inc: { walletBalance: amount }
      });

      console.log(`USDT deposit confirmed: ${amount}`);
      return;
    }

    deposit.status = "rejected";
    await deposit.save();
  } catch (err) {
    console.error("Deposit check error:", err.message);
  }
}

function watchDeposits() {
  console.log("Crypto deposit watcher started ✅");

  cron.schedule("*/1 * * * *", async () => {
    try {
      console.log("Checking pending/detected crypto deposits...");

      const pendingDeposits = await Deposit.find({
        status: { $in: ["pending", "detected"] }
      });

      for (const deposit of pendingDeposits) {
        await checkDeposit(deposit);
      }
    } catch (error) {
      console.error("Crypto watcher error:", error.message);
    }
  });
}

module.exports = watchDeposits;