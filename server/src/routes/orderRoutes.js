import express from "express";
import { adminOnly, authenticate } from "../middleware/auth.js";
import {
  createOrder,
  deleteOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
} from "../controllers/orderController.js";

const router = express.Router();

router.post("/", authenticate, createOrder);
router.get("/", authenticate, getAllOrders);
router.get("/:id", authenticate, getOrderById);
router.patch("/:id/status", ...adminOnly, updateOrderStatus);
router.delete("/:id", ...adminOnly, deleteOrder);

export default router;
