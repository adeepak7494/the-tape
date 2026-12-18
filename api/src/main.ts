import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import express, { type NextFunction, type Request, type Response } from 'express';
import { join } from 'node:path';
import { AppModule } from './app.module';
import { ImportService } from './content/import.service';
import { DatabaseService } from './db/database.service';
import { assertRuntimeSecrets, contentDir, loadEnv } from './env';

async function bootstrap() {
  loadEnv();
  assertRuntimeSecrets();
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use(express.json({ limit: '2mb' }));
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: (process.env.WEB_ORIGIN ?? 'http://localhost:4200').split(','),
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.use('/api/media', express.static(join(contentDir(), 'images')));
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Vary', 'Authorization');
    next();
  });
  await app.get(DatabaseService).migrate();
  const importer = app.get(ImportService);
  await importer.importCatalogs();
  await importer.seedWriter();
  if ((await importer.counts()).posts === 0) {
    const imported = await importer.importAll();
    console.log(`Imported ${imported.posts} post(s) and ${imported.charts} chart(s).`);
  }
  await app.listen(process.env.PORT ?? 3000);
}

bootstrap();
