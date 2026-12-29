CREATE TABLE chapters (
    id TEXT NOT NULL,
    branch_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    PRIMARY KEY (id, branch_id),

    FOREIGN KEY (project_id)
        REFERENCES projects(id)
        ON DELETE CASCADE,
    FOREIGN KEY (branch_id)
        REFERENCES branches(id)
        ON DELETE CASCADE
);
