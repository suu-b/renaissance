import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { ChapterObject } from "@renaissance/shared";
import { mapRowToChapter } from "./mappers.js";
import {
  ChapterRow,
  CreateChapterInput,
  CreateChapterInputSchema,
  UpdateChapterNameInputSchema,
} from "./models.js";
import { QueryLoader } from "./query_loader.js";

export class ChaptersIndex {
  constructor(
    private readonly db: DatabaseSync,
    private readonly queryLoader: QueryLoader,
  ) {}

  public getChapterById(id: string, branchId?: string): ChapterObject | null {
    const row = branchId
      ? (this.db
          .prepare(
            this.queryLoader.load("chapters/get_chapter_by_id_and_branch.sql"),
          )
          .get(id, branchId) as ChapterRow | undefined)
      : (this.db
          .prepare(this.queryLoader.load("chapters/get_chapter_by_id.sql"))
          .get(id) as ChapterRow | undefined);

    return row ? mapRowToChapter(row) : null;
  }

  public getChapterWithProjectId(
    id: string,
    branchId?: string,
  ): { chapter: ChapterObject; projectId: string; branchId: string } | null {
    const row = branchId
      ? (this.db
          .prepare(
            this.queryLoader.load("chapters/get_chapter_by_id_and_branch.sql"),
          )
          .get(id, branchId) as ChapterRow | undefined)
      : (this.db
          .prepare(this.queryLoader.load("chapters/get_chapter_by_id.sql"))
          .get(id) as ChapterRow | undefined);

    if (!row) return null;
    return {
      chapter: mapRowToChapter(row),
      projectId: row.project_id,
      branchId: row.branch_id,
    };
  }

  public getChaptersByProjectId(projectId: string): ChapterObject[] {
    const sql = this.queryLoader.load("chapters/get_chapters_by_project_id.sql");
    const rows = this.db
      .prepare(sql)
      .all(projectId) as unknown as ChapterRow[];
    return rows.map(mapRowToChapter);
  }

  public getChaptersByBranchId(
    projectId: string,
    branchId: string,
  ): ChapterObject[] {
    const sql = this.queryLoader.load("chapters/get_chapters_by_branch_id.sql");
    const rows = this.db
      .prepare(sql)
      .all(projectId, branchId) as unknown as ChapterRow[];
    return rows.map(mapRowToChapter);
  }

  public createChapter(input: CreateChapterInput): ChapterObject {
    const parsed = CreateChapterInputSchema.parse(input);
    const id = parsed.id ?? randomUUID();
    const now = new Date().toISOString();

    const sql = this.queryLoader.load("chapters/create_chapter.sql");
    this.db
      .prepare(sql)
      .run(id, parsed.branchId, parsed.projectId, parsed.name, now, now);
    return this.getChapterById(id, parsed.branchId)!;
  }

  public updateChapterName(
    id: string,
    branchId: string,
    name: string,
  ): ChapterObject | null {
    const parsed = UpdateChapterNameInputSchema.parse({ name });
    const sql = this.queryLoader.load("chapters/update_chapter_name.sql");
    const result = this.db
      .prepare(sql)
      .run(parsed.name, new Date().toISOString(), id, branchId);
    if (Number(result.changes) === 0) {
      return null;
    }
    return this.getChapterById(id, branchId);
  }

  public touchChapter(id: string, branchId: string): void {
    const sql = this.queryLoader.load("chapters/touch_chapter.sql");
    this.db.prepare(sql).run(new Date().toISOString(), id, branchId);
  }

  public deleteChapterFromBranch(id: string, branchId: string): boolean {
    const sql = this.queryLoader.load(
      "chapters/delete_chapter_by_id_and_branch.sql",
    );
    const result = this.db.prepare(sql).run(id, branchId);
    return Number(result.changes) > 0;
  }

  public deleteChapterById(id: string): boolean {
    const sql = this.queryLoader.load("chapters/delete_chapter_by_id.sql");
    const result = this.db.prepare(sql).run(id);
    return Number(result.changes) > 0;
  }

  public copyBranchChapters(
    sourceBranchId: string,
    targetBranchId: string,
  ): void {
    const sql = this.queryLoader.load("chapters/copy_branch_chapters.sql");
    this.db.prepare(sql).run(targetBranchId, sourceBranchId);
  }

  public mergeBranchChapters(
    sourceBranchId: string,
    targetBranchId: string,
  ): void {
    const sql = this.queryLoader.load("chapters/merge_branch_chapters.sql");
    this.db.prepare(sql).run(targetBranchId, sourceBranchId);
  }
}
