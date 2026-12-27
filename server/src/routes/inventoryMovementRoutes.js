import express from "express";
import { staffOrAdmin } from "../middleware/auth.js";
import {
  createInventoryMovement,
  getAllInventoryMovements,
  getInventoryMovementById,
} from "../controllers/inventoryMovementController.js";

const router = express.Router();

router.use(...staffOrAdmin);

router.post("/", createInventoryMovement);
router.get("/", getAllInventoryMovements);
router.get("/:id", getInventoryMovementById);

export default router;
