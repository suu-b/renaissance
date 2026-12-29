INSERT INTO chapters (id, branch_id, project_id, name, created_at, updated_at)
SELECT id, ?, project_id, name, created_at, updated_at
FROM chapters
WHERE branch_id = ?
ON CONFLICT(id, branch_id) DO UPDATE SET
    name = excluded.name,
    updated_at = excluded.updated_at;
