const nodemailer = require("nodemailer");

async function sendAuthCode(email, code) {
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    await transporter.sendMail({
      from: '"Fortune Real Estate LLC" <fortunerealestate50@gmail.com>',
      to: email,
      subject: "Your Login Authentication Code",
      html: `
        <h2>Fortune Real Estate LLC</h2>
        <p>Your login authentication code is:</p>
        <h1>${code}</h1>
        <p>This code expires in 10 minutes.</p>
      `
    });

    console.log("Auth code sent successfully");
  } catch (error) {
    console.error("Email sending error:", error.message);
    throw new Error("Failed to send authentication code");
  }
}

module.exports = sendAuthCode;