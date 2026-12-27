import express from "express";
import {
  adminOnly,
  optionalAuthenticate,
  staffOrAdmin,
} from "../middleware/auth.js";
import {
  createCategory,
  deleteCategory,
  getAllCategories,
  getCategoryId,
  updateCategory,
} from "../controllers/categoryController.js";

const router = express.Router();

router.post("/", ...staffOrAdmin, createCategory);
router.get("/", optionalAuthenticate, getAllCategories);
router.get("/:id", optionalAuthenticate, getCategoryId);
router.patch("/:id", ...staffOrAdmin, updateCategory);
router.delete("/:id", ...adminOnly, deleteCategory);

export default router;
