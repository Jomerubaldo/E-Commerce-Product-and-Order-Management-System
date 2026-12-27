import express from "express";
import {
  adminOnly,
  authenticate,
  customerOnly,
  staffOrAdmin,
} from "../middleware/auth.js";
import {
  cancelOrder,
  createOrder,
  deleteOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
} from "../controllers/orderController.js";

const router = express.Router();

// Only customers can place orders. Admins manage orders instead of shopping.
router.post("/", ...customerOnly, createOrder);
router.get("/", authenticate, getAllOrders);
router.get("/:id", authenticate, getOrderById);
router.patch("/:id/cancel", ...customerOnly, cancelOrder);
router.patch("/:id/status", ...staffOrAdmin, updateOrderStatus);
router.delete("/:id", ...adminOnly, deleteOrder);

export default router;
