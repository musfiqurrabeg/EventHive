import { RequestHandler } from "express";
import { sendSuccess } from "../../utils/response";
import * as authService from "./auth.service";

export const signup: RequestHandler = async (req, res) => {
  const user = await authService.signup(req.body);
  sendSuccess(res, 201, "User registered successfully", user);
};

export const login: RequestHandler = async (req, res) => {
  const result = await authService.login(req.body);
  sendSuccess(res, 200, "Login successful", result);
};
