import express from "express";
import validateRequest from "../../errorHandler/validateRequest";
import authenticate from "../../middlewares/auth";
import { superAdminOnly } from "../../middlewares/authorize";
import { admissionIpLimit } from "../../middlewares/rateLimit";
import { AdmissionController } from "./admission.controller";
import { AdmissionValidation } from "./admission.validation";

const router = express.Router();

// Public: the school's admission form (no login); the school is the one on the hostname.
// Must stay above the login gate below.
router.post("/apply", admissionIpLimit, validateRequest({ body: AdmissionValidation.apply }), AdmissionController.apply);

// who applied: the school super admin only
router.use(authenticate("SCHOOL"), superAdminOnly);

router.get("/applications", validateRequest({ query: AdmissionValidation.listQuery }), AdmissionController.list);
router.patch(
  "/applications/:id",
  validateRequest({ params: AdmissionValidation.idParams, body: AdmissionValidation.updateStatus }),
  AdmissionController.updateStatus,
);

export const admissionRoutes = router;
