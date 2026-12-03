import express from "express";
import { adminOnly } from "../middleware/auth.js";
import {
  createOrderItem,
  deleteOrderItem,
  getAllOrderItems,
  getOrderItemById,
  updateOrderItem,
} from "../controllers/orderItemController.js";

const router = express.Router();

// Order items are managed internally by checkout. Direct CRUD is admin-only so
// customers cannot forge prices or quantities.
router.use(...adminOnly);

router.post("/", createOrderItem);
router.get("/", getAllOrderItems);
router.get("/:id", getOrderItemById);
router.put("/:id", updateOrderItem);
router.delete("/:id", deleteOrderItem);

export default router;
