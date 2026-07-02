import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sessionRouter from "./session";
import jobsRouter from "./jobs";
import unlockRouter from "./unlock";
import cronRouter from "./cron";
import pushRouter from "./push";
import webhookRouter from "./webhook";
import subscriptionRouter from "./subscription";
import { requireAccessKey } from "../middleware/auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(unlockRouter);
router.use(cronRouter);
router.use(webhookRouter);
router.use(requireAccessKey);
router.use(sessionRouter);
router.use(jobsRouter);
router.use(pushRouter);
router.use(subscriptionRouter);

export default router;
