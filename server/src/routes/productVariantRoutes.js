import express from "express";
import { adminOnly, staffOrAdmin } from "../middleware/auth.js";
import {
  createProductVariant,
  deleteProductVariant,
  getAllProductVariants,
  getProductVariantById,
  updateProductVariant,
} from "../controllers/productVariantController.js";

const router = express.Router();

router.post("/", ...staffOrAdmin, createProductVariant);
router.get("/", getAllProductVariants);
router.get("/:id", getProductVariantById);
router.patch("/:id", ...staffOrAdmin, updateProductVariant);
router.delete("/:id", ...adminOnly, deleteProductVariant);

export default router;
