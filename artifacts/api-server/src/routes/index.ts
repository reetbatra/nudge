import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sessionRouter from "./session";
import jobsRouter from "./jobs";
import subscriptionRouter from "./subscription";
import configRouter from "./config";

const router: IRouter = Router();

router.use(healthRouter);
router.use(sessionRouter);
router.use(jobsRouter);
router.use(subscriptionRouter);
router.use(configRouter);

export default router;
