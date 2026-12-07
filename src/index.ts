import dotenv from "dotenv";
import cors from "cors";
import express, { type Request, type Response } from "express";
import AuthRouter from "./routes/authroutes.js";
import AdminRouter from "./routes/adminRoutes.js";

dotenv.config();

const app = express();

app.use(
  cors({
    origin: ["http://localhost:3000", "http://localhost:3001"],
    credentials: true,
  }),
);

app.use(express.json());
app.use("/api", AuthRouter);
app.use("/api/admin", AdminRouter);

const PORT = process.env.PORT || 8000;
const HOST = process.env.HOST || "localhost";

app.get("/", (_req: Request, res: Response) => {
  return res.json({
    message: "Authentication System API is running",
  });
});

app.listen(PORT, () => {
  console.log(`server is running at http://${HOST}:${PORT}`);
});
