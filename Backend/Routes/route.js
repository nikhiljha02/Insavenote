import { Router } from "express";
import { OAuth2Client } from "google-auth-library";
import User from "../model/userSchema.js";
import {
  createSession,
  destroySession,
  getSessionUserId,
} from "../middleware/sessionCookie.js";

const router = Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    picture: user.picture || "",
  };
}

router.post("/logout", async (req, res) => {
  try {
    await destroySession(req, res);
    return res.json({ message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout error:", error.message);
    return res.status(500).json({ message: "Logout failed" });
  }
});

router.get("/getMe", async (req, res) => {
  try {
    const userId = await getSessionUserId(req);
    if (!userId) return res.status(401).json({ message: "Not authenticated" });

    const user = await User.findById(userId).lean();
    if (!user) {
      await destroySession(req, res);
      return res.status(401).json({ message: "User not found" });
    }
    return res.json({ clientUser: publicUser(user) });
  } catch (error) {
    console.error("Get current user error:", error.message);
    return res.status(500).json({ message: "Could not restore your session" });
  }
});

router.post("/google", async (req, res) => {
  try {
    // console.log(req);
    const { credential } = req.body || {};
    if (typeof credential !== "string" || credential.length > 10000) {
      return res.status(400).json({ message: "Google credential is required" });
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res
        .status(503)
        .json({ message: "Google sign-in is not configured" });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      return res
        .status(401)
        .json({ message: "Google account could not be verified" });
    }

    const email = payload.email.trim().toLowerCase();
    const existingEmailUser = await User.findOne({ email })
      .select("googleId")
      .lean();
    if (existingEmailUser && existingEmailUser.googleId !== payload.sub) {
      return res.status(409).json({
        message:
          "An account with this email already exists. Sign in using its existing method.",
      });
    }

    const user = await User.findOneAndUpdate(
      { googleId: payload.sub },
      {
        $set: {
          name: payload.name || email,
          email,
          picture: payload.picture || "",
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    await createSession(res, user._id);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message:
          "An account with this email already exists. Sign in using its existing method.",
      });
    }
    if (
      error.message?.includes("Wrong recipient") ||
      error.message?.includes("Invalid token")
    ) {
      return res.status(401).json({ message: "Invalid Google credential" });
    }
    console.error("Google login error:", error.message);
    return res.status(500).json({ message: "Google sign-in failed" });
  }
});

export default router;
