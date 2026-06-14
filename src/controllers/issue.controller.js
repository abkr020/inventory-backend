import { neonQuery } from "../db/neonPostgresDB.js";

export const createIssue = async (req, res) => {
    try {
        const { userId, bookIds, workflowId } = req.body;

        if (!userId) {
            return res.status(400).json({ message: "User id required" });
        }

        if (!bookIds?.length) {
            return res.status(400).json({ message: "Select books" });
        }

        /*
        1. GET WORKFLOW (use frontend workflowId OR default)
        */
        const wfRes = await neonQuery(
            `
            SELECT id, start_step_id
            FROM workflows
            WHERE id = $1
            `,
            [workflowId || 1]
        );

        if (!wfRes.rows.length) {
            return res.status(404).json({
                message: "Workflow not found",
            });
        }

        const workflow = wfRes.rows[0];

        /*
        2. CREATE ISSUE HEADER
        */
        const issueRes = await neonQuery(
            `
            INSERT INTO issue_requests
            (
                user_id,
                workflow_id,
                current_step_id,
                status
            )
            VALUES
            ($1, $2, $3, 'PENDING')
            RETURNING id
            `,
            [
                userId,
                workflow.id,
                workflow.start_step_id,
                // workflow.next_id,
            ]
        );

        const issueId = issueRes.rows[0].id;

        /*
        3. INSERT BOOKS
        */
        for (const bookId of bookIds) {
            await neonQuery(
                `
                INSERT INTO issue_request_items
                (
                    issue_id,
                    book_id,
                    quantity
                )
                VALUES
                ($1, $2, 1)
                `,
                [issueId, bookId]
            );
        }

        return res.json({
            message: "Issue created",
            issueId,
            workflowId: workflow.id,
            currentStepId: workflow.start_step_id,
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: "Failed to create issue",
        });
    }
};
export const issueBook =
    async (
        req,
        res
    ) => {

        try {

            const {
                userId,
                bookId
            }
                =
                req.body;

            const workflow =
                await neonQuery(
                    `
SELECT id
FROM workflows
WHERE name =
'Library Book Issue'
LIMIT 1
`
                );

            await neonQuery(

                `
INSERT INTO issue_requests
(

user_id,

book_id,

workflow_id,

current_step

)

VALUES

(

$1,

$2,

$3,

1

)

RETURNING *
`,

                [
                    userId,

                    bookId,

                    workflow.rows[0].id
                ]

            );

            res.json({
                message:
                    "Issue request created"
            });

        }

        catch (error) {

            console.log(
                error
            );

            res
                .status(500)
                .json({
                    message:
                        "Failed"
                });

        }

    };



export const getInbox = async (req, res) => {
    try {
        const { email } = req.query;

        if (!email) {
            return res.status(400).json({
                message: "Email required",
            });
        }

        // 1. Get user
        const userRes = await neonQuery(
            `SELECT * FROM users WHERE email = $1`,
            [email]
        );

        if (!userRes.rows.length) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        const user = userRes.rows[0];

        // 2. BASE QUERY
        const baseQuery = `
            SELECT
                ir.id AS issue_id,
                ir.status,
                ir.current_step_id,
                ir.workflow_id,

                w.name AS workflow_name,
                ws_current.step_name AS current_step_name,

                json_agg(
                    jsonb_build_object(
                        'id', sw.id,
                        'step', sw.step_name,
                        'nextId', sw.next_id
                    )
                    ORDER BY sw.id
                ) AS workflow,

                json_agg(
                    jsonb_build_object(
                        'book_id', b.id,
                        'title', b.title,
                        'author', b.author
                    )
                ) AS books

            FROM issue_requests ir

            JOIN users u
                ON u.id = ir.user_id

            JOIN workflows w
                ON w.id = ir.workflow_id

            JOIN workflow_steps ws_current
                ON ws_current.id = ir.current_step_id

            JOIN workflow_steps sw
                ON sw.workflow_id = ir.workflow_id

            JOIN issue_request_items iri
                ON iri.issue_id = ir.id

            JOIN books b
                ON b.id = iri.book_id
        `;

        let result;

        // 3. STUDENT VIEW (own issues only)
        if (user.role === "Student") {
            result = await neonQuery(
                baseQuery +
                `
                WHERE ir.user_id = $1
                GROUP BY
                    ir.id,
                    w.name,
                    ws_current.step_name
                ORDER BY ir.id DESC
                `,
                [user.id]
            );
        }

        // 4. TEACHER VIEW (class + section filtering)
        else if (user.role === "Teacher") {
            result = await neonQuery(
                baseQuery +
                `
                WHERE
                    $1 = ANY(ws_current.allowed_roles)
                    AND u.class = $2
                    AND u.section = $3
                    AND ir.status = 'PENDING'

                GROUP BY
                    ir.id,
                    w.name,
                    ws_current.step_name
                ORDER BY ir.id DESC
                `,
                [
                    user.role,
                    user.class,
                    user.section,
                ]
            );
        }

        // 5. OTHER ROLES (LIBRARIAN / ADMIN)
        else {
            result = await neonQuery(
                baseQuery +
                `
                WHERE
                    $1 = ANY(ws_current.allowed_roles)
                    AND ir.status = 'PENDING'

                GROUP BY
                    ir.id,
                    w.name,
                    ws_current.step_name
                ORDER BY ir.id DESC
                `,
                [user.role]
            );
        }
        console.log("user", user);

        return res.json(result.rows);

    } catch (error) {
        console.log("Inbox Error:", error);

        return res.status(500).json({
            message: "Failed to load inbox",
        });
    }
};