import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool, QueryResultRow } from 'pg';

export type QueryFn = <T extends QueryResultRow = QueryResultRow>(sql: string, params?: unknown[]) => Promise<T[]>;

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set');
    this.pool = new Pool({ connectionString });
  }

  async query<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.pool.query<T>(sql, params);
    return result.rows;
  }

  async tx<T>(fn: (query: QueryFn) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    const query: QueryFn = async <R extends QueryResultRow>(sql: string, params: unknown[] = []) => {
      const result = await client.query<R>(sql, params);
      return result.rows;
    };
    try {
      await client.query('BEGIN');
      const value = await fn(query);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async migrate(): Promise<void> {
    const sql = readFileSync(resolve(process.cwd(), 'sql/001_schema.sql'), 'utf8');
    await this.pool.query(sql);
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
