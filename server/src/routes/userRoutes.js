import express from "express";
import { adminOnly } from "../middleware/auth.js";
import {
  createUser,
  deleteUser,
  getAllUsers,
  getUserById,
  updateUser,
} from "../controllers/userController.js";

const router = express.Router();

router.post("/", ...adminOnly, createUser);
router.get("/", ...adminOnly, getAllUsers);
router.get("/:id", ...adminOnly, getUserById);
router.patch("/:id", ...adminOnly, updateUser);
router.delete("/:id", ...adminOnly, deleteUser);

export default router;
