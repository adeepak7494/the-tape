import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AuthService } from './auth/auth.service';
import { WriterGuard } from './auth/writer.guard';
import { ImportService } from './content/import.service';
import { DbModule } from './db/db.module';
import { EditorService } from './editor/editor.service';
import { PostsService } from './posts/posts.service';
import { SubscribeService } from './subscribe/subscribe.service';

@Module({
  imports: [DbModule],
  controllers: [AppController],
  providers: [PostsService, AuthService, WriterGuard, SubscribeService, EditorService, ImportService],
})
export class AppModule {}
