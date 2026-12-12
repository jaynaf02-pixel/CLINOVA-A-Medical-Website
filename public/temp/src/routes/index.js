import { Router } from "express";
import authRoutes from "./auth.routes.js";
import familyRoutes from "./family.routes.js";
import doctorsRoutes from "./doctors.routes.js";
import appointmentsRoutes from "./appointments.routes.js";
import recordsRoutes from "./records.routes.js";
import assistantRoutes from "./assistant.routes.js";

const router = Router();
router.use("/auth", authRoutes);
router.use("/family", familyRoutes);
router.use("/doctors", doctorsRoutes);
router.use("/appointments", appointmentsRoutes);
router.use("/records", recordsRoutes);
router.use("/assistant", assistantRoutes);

export default router;
