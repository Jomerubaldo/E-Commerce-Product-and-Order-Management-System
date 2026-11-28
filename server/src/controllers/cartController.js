import * as cartService from "../services/cartService.js";
import { handleError, parseIdParam } from "../utils/helpers.js";

export const getMyCart = async (req, res) => {
  try {
    const cart = await cartService.getCartByUserId(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Cart retrieved successfully.",
      data: cart,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getAllCarts = async (req, res) => {
  try {
    const carts = await cartService.getAllCarts();

    return res.status(200).json({
      success: true,
      message: "Carts retrieved successfully.",
      data: carts,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getCartById = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const cart = await cartService.getCartById(id);

    return res.status(200).json({
      success: true,
      message: "Cart retrieved successfully.",
      data: cart,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deleteCart = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const cart = await cartService.deleteCart(id);

    return res.status(200).json({
      success: true,
      message: "Cart deleted successfully.",
      data: cart,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
