import { Router } from "express";
import AdminController from "../controllers/adminControllers.js";
import AuthMiddleware from "../middlewares/authMiddlewares.js";

const router: Router = Router();

router.use(AuthMiddleware.authenticate, AuthMiddleware.requireAdmin);

router.get("/stats", AdminController.getStats);
router.get("/users", AdminController.listUsers);
router.post("/users", AdminController.createUser);
router.patch("/users/:id", AdminController.updateUser);
router.delete("/users/:id", AdminController.deleteUser);
router.get("/otps", AdminController.listOtps);

export default router;
