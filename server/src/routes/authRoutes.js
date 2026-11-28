import express from "express";
import { authenticate } from "../middleware/auth.js";
import {
  getMe,
  login,
  register,
  updateMe,
} from "../controllers/authController.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", authenticate, getMe);
router.patch("/me", authenticate, updateMe);

export default router;
