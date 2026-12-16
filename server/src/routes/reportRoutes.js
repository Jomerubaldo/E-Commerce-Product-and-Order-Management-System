import express from "express";
import { adminOnly } from "../middleware/auth.js";
import {
  getDashboardSummary,
  getSalesReport,
  getSalesTrend,
} from "../controllers/reportController.js";
import { getDatabaseInsights } from "../controllers/advancedSqlController.js";

const router = express.Router();

router.get("/dashboard", ...adminOnly, getDashboardSummary);
router.get("/sales", ...adminOnly, getSalesReport);
router.get("/sales-trend", ...adminOnly, getSalesTrend);
router.get("/database-insights", ...adminOnly, getDatabaseInsights);

export default router;
