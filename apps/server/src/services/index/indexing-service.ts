import { DatabaseSync } from "node:sqlite";
import { BranchesIndex } from "./branches-index.js";
import { ChaptersIndex } from "./chapters-index.js";
import { NotesIndex } from "./notes-index.js";
import { ProjectsIndex } from "./projects-index.js";
import { QueryLoader } from "./query_loader.js";
import { UsersIndex } from "./users-index.js";
import { WorkspacesIndex } from "./workspaces-index.js";

export class IndexingService {
  public readonly usersIndex: UsersIndex;
  public readonly workspacesIndex: WorkspacesIndex;
  public readonly projectsIndex: ProjectsIndex;
  public readonly chaptersIndex: ChaptersIndex;
  public readonly branchesIndex: BranchesIndex;
  public readonly notesIndex: NotesIndex;

  constructor(
    db: DatabaseSync,
    queryLoader: QueryLoader = new QueryLoader(),
  ) {
    this.usersIndex = new UsersIndex(db, queryLoader);
    this.workspacesIndex = new WorkspacesIndex(db, queryLoader);
    this.projectsIndex = new ProjectsIndex(db, queryLoader);
    this.chaptersIndex = new ChaptersIndex(db, queryLoader);
    this.branchesIndex = new BranchesIndex(db, queryLoader);
    this.notesIndex = new NotesIndex(db, queryLoader);
  }
}
