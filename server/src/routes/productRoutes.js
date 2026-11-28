import express from "express";
import { adminOnly, optionalAuthenticate } from "../middleware/auth.js";
import {
  createProduct,
  deleteProduct,
  getAllProducts,
  getProductId,
  getProductSlug,
  updateProduct,
} from "../controllers/productController.js";

const router = express.Router();

router.post("/", ...adminOnly, createProduct);
router.get("/", optionalAuthenticate, getAllProducts);
router.get("/slug/:slug", optionalAuthenticate, getProductSlug);
router.get("/:id", optionalAuthenticate, getProductId);
router.patch("/:id", ...adminOnly, updateProduct);
router.delete("/:id", ...adminOnly, deleteProduct);

export default router;
