import express from "express";

import {
    createIssue, getInbox,advanceIssueStep
} from "../controllers/issue.controller.js";

const router =
    express.Router();

router.get("/inbox", getInbox);
router.post(
    "/",
    createIssue
);
router.post("/advance", advanceIssueStep);


export default router;