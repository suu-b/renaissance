# Indexing Service

Indexing Service will the server's interface with the **SQLite database**. It will serve metadata related queries and recieve and apply updates to the domain resources (**users**, **workspaces** etc.).

## 1. Running SQL queries
I have decided to implement concrete sql queries designed around application needs. They would reside inside: `/apps/server/src/db/queries`. 
Example:
```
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
    ON c.branch_id = b.id
WHERE w.id = ?;
```

A generic query loader (`/apps/server/src/services/index/query_loader`) will be able to load them. 

Conceptually - 

```
CLASS QueryLoader:
    PRIVATE cache = HashMap<String, String>();
    CONSTRUCTOR QueryLoader(){};
    PRIVATE LOAD(queryName: STRING):
        IF cache.HAS(queryName) RETURN cache.GET(queryName);

        # queryName is the path as well
        query = FILE(queryName).READ();

        cache.SET(queryname, query);
        RETURN query;
```


This way, the actual index service modules would be **declarative** - import the query needed and the query loader to run it. During SQL failures, we can easily segregate between SQL and the index service.


### SQL Queries
#### 1. Users

1. **Get All Users**
```
SELECT * FROM users;
```
2. **Get User by Id**
```
SELECT * FROM users WHERE id = ?;
```

3. **Insert User Display Name**
```
UPDATE users SET display_name = ? WHERE id = ?;
```

4. **Update User by Id**
```
SELECT * FROM users WHERE id = ?;
```

#### 2. Workspaces
1. **Get all workspaces**
```
SELECT * FROM workspaces;
```

2. **Get all workspaces filtered by user id**
```
SELECT * FROM workspaces WHERE user_id = ?;
```

3. **Get workspace by id**
```
SELECT * FROM workspaces WHERE id = ?;
```

4. **Insert workspace**
```
INSERT INTO workspaces (id, user_id, name, created_at) VALUES (?, ?, ?, ?);
```

4. **Update workspace name by Id**
```
UPDATE workspaces SET name = ? WHERE id = ?;
```

5. **Delete workspace name by Id**
```
DELETE workspaces SET name = ? WHERE id = ?;
```

#### 2. Projects

1. **Get all projects of the user given the current workspace**
```
SELECT p.*, u.* FROM projects p JOIN workspaces w ON p.workspace_id = w.id JOIN users u ON w.user_id = u.id WHERE w.id = ? AND u.id = ?;
```

2. **Create project**
```
INSERT INTO projects (id, workspace_id, name, description, default_branch, created_at, updated_at)
VALUES (?, ?, ?, ?, ?, ?, ?);
```

3. **Get project by id**
```
SELECT * FROM projects WHERE id = ?;
```

4. **Update project name or description or default branch by id**
```
UPDATE projects SET ${fields.join(", ")} WHERE id = ?;
```

5. **Delete project by id**
```
DELETE FROM projects WHERE id = ?;
```

#### 3. Chapters
1. **Get chapter by id (fallback)**
```
SELECT * FROM chapters WHERE id = ? LIMIT 1;
```

2. **Get chapter by id and branch id**
```
SELECT * FROM chapters WHERE id = ? AND branch_id = ?;
```

3. **Get chapters by project id**
```
SELECT * FROM chapters WHERE project_id = ? ORDER BY created_at ASC;
```

4. **Get chapters by branch id**
```
SELECT * FROM chapters WHERE project_id = ? AND branch_id = ? ORDER BY created_at ASC;
```

5. **Create chapter**
```
INSERT INTO chapters (id, branch_id, project_id, name, created_at) VALUES (?, ?, ?, ?, ?);
```

6. **Update chapter name**
```
UPDATE chapters SET name = ? WHERE id = ? AND branch_id = ?;
```

7. **Delete chapter from branch**
```
DELETE FROM chapters WHERE id = ? AND branch_id = ?;
```

8. **Copy chapters on branch creation**
```
INSERT OR IGNORE INTO chapters (id, branch_id, project_id, name, created_at)
SELECT id, ?, project_id, name, created_at
FROM chapters
WHERE branch_id = ?;
```

9. **Merge chapters into target branch**
```
INSERT INTO chapters (id, branch_id, project_id, name, created_at)
SELECT id, ?, project_id, name, created_at
FROM chapters
WHERE branch_id = ?
ON CONFLICT(id, branch_id) DO UPDATE SET name = excluded.name;
```

#### 4. Branches
1. **Get branch by id**
```
SELECT * FROM branches WHERE id = ?;
```

2. **Get branches by project id**
```
SELECT * FROM branches WHERE project_id = ? ORDER BY created_at ASC;
```

3. **Delete branch by id**
```
DELETE FROM branches WHERE id = ?;
```

## 2. Mapper
We will need intermediate mapper methods to map each of the database result rows to data models. For instance - 
```
FUNCTION mapperBranch(row):
    RETURN {
        id: row.id,
        name: row.name,
        createdAt: DATE(row.created_at)
    }
```

## 3. Structure
Each of the domain resource would have their own indexing class. For example, **users** would have `UsersIndex`. A common `IndexingService` would initialize them and would be called like this:
`indexingService.usersIndex.getUserById(user_id)`.

### 4. Data Models
Following Zod models will be created:

```
export const UserSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
  createdAt: z.coerce.date(),
});

export const WorkspaceSchema = z.object({
    id: z.string(),
    name: z.string().min(1),
    createdAt: z.coerce.date()
});

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  description: z.string(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  user: UserSchema,
  defaultBranch: z.string().nullable(),
});

export const ChapterSchema = z.object({
    id: z.string(),
    name: z.string().min(1),
    createdAt: z.coerce.date(),
});

export const BranchSchema = z.object({
    id: z.string(),
    name: z.string().min(1),
    createdAt: z.coerce.date(),
});
```

Additionally, some more data models be needed for the service to handle operations internally. 