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
)=>{

try{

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

catch(error){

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