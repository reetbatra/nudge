import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sessionRouter from "./session";
import jobsRouter from "./jobs";
import cronRouter from "./cron";
import pushRouter from "./push";

const router: IRouter = Router();

router.use(healthRouter);
router.use(cronRouter);
router.use(sessionRouter);
router.use(jobsRouter);
router.use(pushRouter);

export default router;
