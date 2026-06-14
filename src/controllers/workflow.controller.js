import { neonQuery } from "../db/neonPostgresDB.js";

export const getWorkflow = async (req, res) => {
    try {
        const workflowId = req.params.id || 1;

        const result = await neonQuery(
            `
            SELECT
                w.id AS workflow_id,
                w.name,

                ws.id,
                ws.step_name,
                ws.allowed_roles,
                ws.next_id

            FROM workflows w
            JOIN workflow_steps ws
                ON ws.workflow_id = w.id

            WHERE w.id = $1
            `,
            [workflowId]
        );

        if (!result.rows.length) {
            return res.status(404).json({
                message: "Workflow not found",
            });
        }

        const rows = result.rows;

        const map = new Map();

        rows.forEach((r) => {
            map.set(r.id, {
                id: r.id,
                step: r.step_name,
                allowedRoles: r.allowed_roles,
                nextId: r.next_id,
            });
        });

        // find start (not pointed by anyone)
        const allIds = new Set(rows.map((r) => r.id));

        const pointedTo = new Set(
            rows
                .map((r) => r.next_id)
                .filter((id) => id !== null && allIds.has(id))
        );

        const startStepId =
            rows.find((r) => !pointedTo.has(r.id))?.id || null;

        // find end (node that doesn't point anywhere)
        const endStepId =
            rows.find((r) => r.next_id === null)?.id || null;

        // build sequence
        const sequence = [];
        let current = startStepId;

        const visited = new Set();

        while (current && map.has(current)) {
            if (visited.has(current)) {
                return res.status(400).json({
                    message: "Invalid workflow: cycle detected",
                });
            }

            visited.add(current);

            const node = map.get(current);
            sequence.push(node);

            current = node.nextId;
        }

        res.json({
            id: rows[0].workflow_id,
            name: rows[0].name,
            startStepId,
            endStepId,
            sequence,
        });

    } catch (error) {
        console.log(error);
        res.status(500).json({
            message: "Failed to load workflow",
        });
    }
};