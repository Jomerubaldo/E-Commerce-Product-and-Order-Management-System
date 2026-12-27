import { z } from "zod";
import jwt from "jsonwebtoken";
import { JWT_EXPIRES_IN, JWT_SECRET } from "../config/jwt.js";
import * as authService from "../services/authService.js";
import { handleError, hasAtLeastOneField } from "../utils/helpers.js";
import { passwordSchema } from "../utils/passwordPolicy.js";

const loginSchema = z.object({
  email: z.string().trim().email().max(191),
  password: z.string().min(1).max(72),
});

const registerSchema = z.object({
  name: z.string().trim().min(1).max(150),
  email: z.string().trim().email().max(191),
  password: passwordSchema,
  phone: z.string().trim().max(30).optional(),
});

const updateMeSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    password: passwordSchema.optional(),
  })
  .refine(hasAtLeastOneField, {
    message: "Provide at least one field to update.",
  });

const signToken = (user) =>
  jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN },
  );

export const register = async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const user = await authService.registerUser(data);
    const token = signToken(user);

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      data: { token, user },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await authService.validateCredentials(email, password);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: { token, user },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getMe = (req, res) =>
  res.status(200).json({
    success: true,
    message: "Authenticated user retrieved successfully.",
    data: req.user,
  });

export const updateMe = async (req, res) => {
  try {
    if (
      req.user.role === "STAFF" &&
      req.body &&
      Object.prototype.hasOwnProperty.call(req.body, "password")
    ) {
      return res.status(403).json({
        success: false,
        message: "Only an administrator can change staff passwords.",
      });
    }

    const data = updateMeSchema.parse(req.body);
    const user = await authService.updateProfile(req.user.id, data);

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data: user,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
