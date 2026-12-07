import { Router } from "express";
import AuthController from "../controllers/authControllers.js";
import AuthMiddleware from "../middlewares/authMiddlewares.js";

const router: Router = Router();

router.post("/auth/register", AuthController.signup);
router.post("/auth/login", AuthController.login);
router.post("/auth/otp/request", AuthController.requestOtp);
router.post("/auth/otp/verify", AuthController.verifyOtp);
router.get("/auth/me", AuthMiddleware.authenticate, AuthController.me);
router.post("/auth/logout", AuthMiddleware.authenticate, AuthController.logout);
router.get(
  "/user/:id",
  AuthMiddleware.authenticate,
  AuthController.getUserById,
);
export default router;
