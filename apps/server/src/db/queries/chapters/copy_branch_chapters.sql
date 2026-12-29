INSERT OR IGNORE INTO chapters (id, branch_id, project_id, name, created_at, updated_at)
SELECT id, ?, project_id, name, created_at, updated_at
FROM chapters
WHERE branch_id = ?;
