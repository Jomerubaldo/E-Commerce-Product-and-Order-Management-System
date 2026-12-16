import express from "express";
import { adminOnly } from "../middleware/auth.js";
import {
  getDashboardSummary,
  getSalesReport,
  getSalesTrend,
  exportSalesReport,
} from "../controllers/reportController.js";
const router = express.Router();

router.get("/dashboard", ...adminOnly, getDashboardSummary);
router.get("/sales", ...adminOnly, getSalesReport);
router.get("/sales/export", ...adminOnly, exportSalesReport);
router.get("/sales-trend", ...adminOnly, getSalesTrend);

export default router;
