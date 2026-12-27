import express from "express";
import upload from "../middleware/upload.js";
import { adminOnly, staffOrAdmin } from "../middleware/auth.js";
import {
  createProductImage,
  deleteProductImage,
  getAllProductImages,
  getProductImageById,
  updateProductImage,
} from "../controllers/productImageController.js";

const router = express.Router();

router.post("/", ...staffOrAdmin, upload.single("image"), createProductImage);
router.get("/", getAllProductImages);
router.get("/:id", getProductImageById);
router.patch("/:id", ...staffOrAdmin, upload.single("image"), updateProductImage);
router.delete("/:id", ...adminOnly, deleteProductImage);

export default router;
