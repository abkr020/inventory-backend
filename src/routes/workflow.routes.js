import express from "express";

import {
  getWorkflow,
} from "../controllers/workflow.controller.js";

const router =
  express.Router();

router.get(
  "/:id",
  getWorkflow
);

export default router;