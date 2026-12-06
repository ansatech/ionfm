import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreateAssetDto } from './dto/create-asset.dto';
import { AssetsService } from './assets.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('assets')
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  list(@Query('status') status?: string, @Query('q') q?: string) {
    return this.assets.list(status, q);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post()
  create(@Body() dto: CreateAssetDto) {
    return this.assets.create(dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: Partial<CreateAssetDto>) {
    return this.assets.update(id, dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.assets.remove(id);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post(':id/log-ppm')
  logPpm(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.assets.logPpmJob(id, user.name);
  }
}
