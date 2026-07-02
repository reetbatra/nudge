import { Router, type IRouter, type Request, type Response } from "express";
import { ACCESS_COOKIE_NAME } from "../middleware/auth";

const router: IRouter = Router();

router.post("/unlock", (req: Request, res: Response) => {
  const accessKey = process.env["NUDGE_ACCESS_KEY"];
  const { key } = req.body as { key?: string };

  if (!accessKey) {
    res.json({ unlocked: true });
    return;
  }

  if (!key || key !== accessKey) {
    res.status(401).json({ error: "Incorrect key" });
    return;
  }

  res.cookie(ACCESS_COOKIE_NAME, accessKey, {
    httpOnly: true,
    sameSite: "none",
    secure: true,
    maxAge: 1000 * 60 * 60 * 24 * 365 * 5,
  });
  res.json({ unlocked: true });
});

export default router;
