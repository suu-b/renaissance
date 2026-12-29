import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { NoteObject } from "@renaissance/shared";
import { mapRowToNote } from "./mappers.js";
import { CreateNoteInput, CreateNoteInputSchema, NoteRow } from "./models.js";
import { QueryLoader } from "./query_loader.js";

export class NotesIndex {
  constructor(
    private readonly db: DatabaseSync,
    private readonly queryLoader: QueryLoader,
  ) {}

  public getNotesByWorkspaceAndUser(
    workspaceId: string,
    userId: string,
  ): NoteObject[] {
    const sql = this.queryLoader.load(
      "notes/get_notes_by_workspace_and_user.sql",
    );
    const rows = this.db
      .prepare(sql)
      .all(workspaceId, userId) as unknown as NoteRow[];
    return rows.map(mapRowToNote);
  }

  public getNoteById(id: string): NoteObject | null {
    const sql = this.queryLoader.load("notes/get_note_by_id.sql");
    const row = this.db.prepare(sql).get(id) as NoteRow | undefined;
    return row ? mapRowToNote(row) : null;
  }

  public createNote(input: CreateNoteInput): NoteObject {
    const parsed = CreateNoteInputSchema.parse(input);
    const id = parsed.id ?? randomUUID();
    const now = new Date().toISOString();

    const sql = this.queryLoader.load("notes/create_note.sql");
    this.db
      .prepare(sql)
      .run(
        id,
        parsed.userId,
        parsed.workspaceId,
        parsed.title,
        parsed.content,
        parsed.color,
        now,
        now,
      );
    return this.getNoteById(id)!;
  }

  public deleteNoteByIdAndUserId(id: string, userId: string): boolean {
    const sql = this.queryLoader.load(
      "notes/delete_note_by_id_and_user_id.sql",
    );
    const result = this.db.prepare(sql).run(id, userId);
    return Number(result.changes) > 0;
  }
}
