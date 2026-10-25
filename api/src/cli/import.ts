import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { ImportService } from '../content/import.service';
import { DatabaseService } from '../db/database.service';
import { assertRuntimeSecrets, loadEnv } from '../env';

async function main() {
  loadEnv();
  assertRuntimeSecrets();
  const app = await NestFactory.createApplicationContext(AppModule);
  await app.get(DatabaseService).migrate();
  await app.get(ImportService).seedWriter();
  const result = await app.get(ImportService).importAll();
  console.log(`Imported ${result.posts} post(s) and ${result.charts} chart(s).`);
  await app.close();
}

main();
