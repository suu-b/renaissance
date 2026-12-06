INSERT OR IGNORE INTO chapters (id, branch_id, project_id, name, created_at)
SELECT id, ?, project_id, name, created_at
FROM chapters
WHERE branch_id = ?;
