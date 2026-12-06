import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { GmailController } from './gmail.controller';
import { GmailRepository } from './gmail.repository';
import { GmailService } from './gmail.service';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'ionfm-dev-secret',
    }),
  ],
  controllers: [GmailController],
  providers: [GmailRepository, GmailService],
})
export class GmailModule {}
