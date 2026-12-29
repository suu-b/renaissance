# Schema Design - Local

We have six tables - **users**, **workspaces**, **projects**, **branches**, **chapters**, and **notes**.
![Schema-design-Local-Chart](local-schema-design-chart.png)

The simplest path is like this - User installs the application, create workspaces and begins.
A **workspace** can have multiple **projects**, a project can have multiple **branches**, and **chapters** are scoped per branch using a composite primary key `(id, branch_id)` (allowing branches to share the same `<id>.json` document history while renaming or deleting chapters independently per branch with cascading deletes on `project_id` and `branch_id`). That's the hierarchy. 
(Further, they should be able to toggle cloud backup, create a cloud profile, connect it to their device, and do the backup. Not a concern as of now)

## See Also
[Data Ownership Boundary](../data-ownership-boundary.md)