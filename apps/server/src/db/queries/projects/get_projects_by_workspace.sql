SELECT
    p.id AS id,
    p.workspace_id AS workspace_id,
    p.name AS name,
    p.description AS description,
    p.default_branch AS default_branch,
    p.created_at AS created_at,
    p.updated_at AS updated_at,
    u.id AS user_id,
    u.display_name AS user_display_name,
    u.created_at AS user_created_at,
    u.updated_at AS user_updated_at
FROM projects p
JOIN workspaces w ON p.workspace_id = w.id
JOIN users u ON w.user_id = u.id
WHERE p.workspace_id = ?
ORDER BY p.updated_at DESC;
