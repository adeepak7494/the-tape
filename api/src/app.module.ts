import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AuthService } from './auth/auth.service';
import { RolesGuard } from './auth/roles.guard';
import { ImportService } from './content/import.service';
import { DbModule } from './db/db.module';
import { EditorService } from './editor/editor.service';
import { MailService } from './mail/mail.service';
import { PostsService } from './posts/posts.service';
import { SubscribeService } from './subscribe/subscribe.service';

@Module({
  imports: [DbModule],
  controllers: [AppController],
  providers: [PostsService, AuthService, RolesGuard, SubscribeService, EditorService, ImportService, MailService],
})
export class AppModule {}
