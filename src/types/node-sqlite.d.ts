declare module "node:sqlite" {
  export interface StatementSync {
    run(...params: (string | number | bigint | Uint8Array | null)[]): {
      changes: number | bigint;
      lastInsertRowid: number | bigint;
    };
    get(...params: (string | number | bigint | Uint8Array | null)[]): unknown;
    all(...params: (string | number | bigint | Uint8Array | null)[]): unknown[];
  }

  export class DatabaseSync {
    constructor(location: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
