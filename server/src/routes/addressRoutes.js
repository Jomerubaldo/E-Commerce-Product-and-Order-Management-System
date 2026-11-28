import express from "express";
import { authenticate } from "../middleware/auth.js";
import {
  createAddress,
  deleteAddress,
  getAllAddresses,
  getAddressById,
  updateAddress,
} from "../controllers/addressController.js";

const router = express.Router();

router.use(authenticate);

router.post("/", createAddress);
router.get("/", getAllAddresses);
router.get("/:id", getAddressById);
router.patch("/:id", updateAddress);
router.delete("/:id", deleteAddress);

export default router;
