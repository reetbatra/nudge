import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sessionRouter from "./session";
import jobsRouter from "./jobs";
import unlockRouter from "./unlock";
import cronRouter from "./cron";
import pushRouter from "./push";
import { requireAccessKey } from "../middleware/auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(unlockRouter);
router.use(cronRouter);
router.use(requireAccessKey);
router.use(sessionRouter);
router.use(jobsRouter);
router.use(pushRouter);

export default router;
