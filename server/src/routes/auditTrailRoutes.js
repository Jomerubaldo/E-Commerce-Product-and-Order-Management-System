import express from "express";
import { adminOnly } from "../middleware/auth.js";
import { getAuditTrail } from "../controllers/auditTrailController.js";

const router = express.Router();

router.use(...adminOnly);

router.get("/", getAuditTrail);

export default router;
