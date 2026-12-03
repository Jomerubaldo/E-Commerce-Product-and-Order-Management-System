import express from "express";
import { adminOnly, customerOnly } from "../middleware/auth.js";
import {
  createCartItem,
  deleteCartItem,
  getAllCartItems,
  getCartItemById,
  updateCartItem,
} from "../controllers/cartItemController.js";

const router = express.Router();

router.post("/", ...customerOnly, createCartItem);
router.patch("/:id", ...customerOnly, updateCartItem);
router.delete("/:id", ...customerOnly, deleteCartItem);
router.get("/", ...adminOnly, getAllCartItems);
router.get("/:id", ...adminOnly, getCartItemById);

export default router;
