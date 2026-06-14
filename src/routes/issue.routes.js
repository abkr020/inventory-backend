import express from "express";

import {
    createIssue, getInbox
} from "../controllers/issue.controller.js";

const router =
    express.Router();

router.get("/inbox", getInbox);
router.post(
    "/",
    createIssue
);

export default router;