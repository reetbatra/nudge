import { Router, type IRouter, type Request, type Response } from "express";

const router: IRouter = Router();

router.get("/config", (_req: Request, res: Response) => {
  res.json({
    dodoProductId: process.env["DODO_PRODUCT_ID"] ?? null,
  });
});

export default router;
