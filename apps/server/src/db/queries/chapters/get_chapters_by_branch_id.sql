SELECT * FROM chapters
WHERE project_id = ? AND branch_id = ?
ORDER BY created_at ASC;
