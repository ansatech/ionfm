import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { GmailController } from './gmail.controller';
import { GmailRepository } from './gmail.repository';
import { GmailService } from './gmail.service';
import { InboxController } from './inbox.controller';
import { InboxService } from './inbox.service';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'ionfm-dev-secret',
    }),
  ],
  controllers: [GmailController, InboxController],
  providers: [GmailRepository, GmailService, InboxService],
})
export class GmailModule {}
