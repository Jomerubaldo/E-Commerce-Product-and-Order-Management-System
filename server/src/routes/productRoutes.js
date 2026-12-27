import express from "express";
import {
  adminOnly,
  optionalAuthenticate,
  staffOrAdmin,
} from "../middleware/auth.js";
import {
  createProduct,
  deleteProduct,
  getAllProducts,
  getProductId,
  getProductSlug,
  updateProduct,
} from "../controllers/productController.js";

const router = express.Router();

router.post("/", ...staffOrAdmin, createProduct);
router.get("/", optionalAuthenticate, getAllProducts);
router.get("/slug/:slug", optionalAuthenticate, getProductSlug);
router.get("/:id", optionalAuthenticate, getProductId);
router.patch("/:id", ...staffOrAdmin, updateProduct);
router.delete("/:id", ...adminOnly, deleteProduct);

export default router;
