import { getSessionUserId } from "./sessionCookie.js";

export default async function authenticateToken(req, res, next) {
  try {
    const userId = await getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    req.user = userId;
    return next();
  } catch (error) {
    return next(error);
  }
}
