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
  ) { }

  public getChapterById(id: string): ChapterObject | null {
    const sql = this.queryLoader.load("chapters/get_chapter_by_id.sql");
    const row = this.db.prepare(sql).get(id) as ChapterRow | undefined;
    return row ? mapRowToChapter(row) : null;
  }

  public getChapterWithProjectId(
    id: string,
  ): { chapter: ChapterObject; projectId: string } | null {
    const sql = this.queryLoader.load("chapters/get_chapter_by_id.sql");
    const row = this.db.prepare(sql).get(id) as ChapterRow | undefined;
    if (!row) return null;
    return {
      chapter: mapRowToChapter(row),
      projectId: row.project_id,
    };
  }

  public getChaptersByProjectId(projectId: string): ChapterObject[] {
    const sql = this.queryLoader.load("chapters/get_chapters_by_project_id.sql");
    const rows = this.db
      .prepare(sql)
      .all(projectId) as unknown as ChapterRow[];
    return rows.map(mapRowToChapter);
  }

  public createChapter(input: CreateChapterInput): ChapterObject {
    const parsed = CreateChapterInputSchema.parse(input);
    const id = parsed.id ?? randomUUID();
    const createdAt = new Date().toISOString();

    const sql = this.queryLoader.load("chapters/create_chapter.sql");
    this.db.prepare(sql).run(id, parsed.projectId, parsed.name, createdAt);
    return this.getChapterById(id)!;
  }

  public updateChapterName(id: string, name: string): ChapterObject | null {
    const parsed = UpdateChapterNameInputSchema.parse({ name });
    const sql = this.queryLoader.load("chapters/update_chapter_name.sql");
    const result = this.db.prepare(sql).run(parsed.name, id);
    if (Number(result.changes) === 0) {
      return null;
    }
    return this.getChapterById(id);
  }

  public deleteChapterById(id: string): boolean {
    const sql = this.queryLoader.load("chapters/delete_chapter_by_id.sql");
    const result = this.db.prepare(sql).run(id);
    return Number(result.changes) > 0;
  }
}
