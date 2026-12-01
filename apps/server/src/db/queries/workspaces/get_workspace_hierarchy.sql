SELECT
    w.id AS workspace_id,
    w.name AS workspace_name,
    p.id AS project_id,
    p.name AS project_name,
    b.id AS branch_id,
    b.name AS branch_name,
    c.id AS chapter_id,
    c.name AS chapter_name
FROM workspaces w
LEFT JOIN projects p
    ON p.workspace_id = w.id
LEFT JOIN branches b
    ON b.project_id = p.id
LEFT JOIN chapters c
    ON c.project_id = p.id
WHERE w.id = ?;
