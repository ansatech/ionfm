import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Res, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { LinkInboxMessageDto, ReplyInboxMessageDto, UpdateInboxMessageDto } from './dto/inbox.dto';
import { GmailService } from './gmail.service';
import { InboxService } from './inbox.service';

/** The shared ION inbox, for the office: every connected mailbox's email in one list. */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DIRECTOR, UserRole.OFFICE)
@Controller('gmail/inbox')
export class InboxController {
  constructor(
    private readonly inbox: InboxService,
    private readonly gmail: GmailService,
  ) {}

  @Get('status')
  status(@CurrentUser() user: AuthUser) {
    return this.gmail.sharedStatus(user.id);
  }

  @Post('sync')
  sync() {
    return this.gmail.syncShared();
  }

  @Get()
  list() {
    return this.inbox.list();
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateInboxMessageDto) {
    return this.inbox.update(id, dto);
  }

  @Post(':id/link')
  link(@Param('id', ParseIntPipe) id: number, @Body() dto: LinkInboxMessageDto, @CurrentUser() user: AuthUser) {
    return this.inbox.link(id, dto, user.name);
  }

  @Post(':id/reply')
  reply(@Param('id', ParseIntPipe) id: number, @Body() dto: ReplyInboxMessageDto, @CurrentUser() user: AuthUser) {
    return this.inbox.reply(id, dto, user.name);
  }

  @Get('attachments/:attId')
  async attachment(@Param('attId', ParseIntPipe) attId: number, @Res() res: any) {
    const a = await this.gmail.attachmentData(attId);
    res.setHeader('Content-Type', a.mimeType);
    res.setHeader('Content-Length', a.data.length);
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(a.filename)}`);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.end(a.data);
  }
}
