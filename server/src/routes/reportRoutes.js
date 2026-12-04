import express from "express";
import { adminOnly } from "../middleware/auth.js";
import {
  getDashboardSummary,
  getSalesReport,
} from "../controllers/reportController.js";
import { getDatabaseInsights } from "../controllers/advancedSqlController.js";

const router = express.Router();

router.get("/dashboard", ...adminOnly, getDashboardSummary);
router.get("/sales", ...adminOnly, getSalesReport);
router.get("/database-insights", ...adminOnly, getDatabaseInsights);

export default router;
