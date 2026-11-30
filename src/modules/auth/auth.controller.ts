import { NextFunction, Request, RequestHandler, Response } from "express";
import { authService } from "./auth.service";

const signup:RequestHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password } = req.body;

    // 1. Validate BEFORE calling the service
    if (!name || !email || !password) {
      res.status(400).json({
        success: false,
        message: "Name, email, and password are required",
      });
      return;
    }

    // 2. authService.register already returns result.rows[0]
    const result = await authService.signup(req.body);

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: result,
    });
  } catch (error: unknown) {
    // Handle PostgreSQL unique violation (e.g., duplicate email)
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      res.status(409).json({
        success: false,
        message: "Email already registered",
      });
      return;
    }
    {
      res.status(400).json({
        success: false,
        message: "invalid email or password",
      });
      return;
    }

    next(error);
  }
};


const login: RequestHandler = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
      return;
    }

    const { user, token } = await authService.login(email, password);

    res.status(200).json({
      success: true,
      message: "Login successfull",
      data: { token,user },
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: error instanceof Error ? error.message : "invalid email or password",
    });
  }
};



export const authController = {
  signup,
  login,  
 };