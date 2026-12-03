import express from "express";
import { adminOnly } from "../middleware/auth.js";
import {
  getDashboardSummary,
  getSalesReport,
} from "../controllers/reportController.js";

const router = express.Router();

router.get("/dashboard", ...adminOnly, getDashboardSummary);
router.get("/sales", ...adminOnly, getSalesReport);

export default router;
