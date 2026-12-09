import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseArrayPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { AssetIdsDto, AssetMediaDto, CreateAssetDto, UpdateAssetDto } from './dto/create-asset.dto';
import { AssetsService } from './assets.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('assets')
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  list(@Query('status') status?: string, @Query('q') q?: string) {
    return this.assets.list(status, q);
  }

  @Get('next-tag')
  nextTag() {
    return this.assets.nextTag();
  }

  /** The asset with this number, for the QR label's /a/:no link. */
  @Get('by-tag/:tag')
  byTag(@Param('tag') tag: string) {
    return this.assets.findByTag(tag);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post()
  create(@Body() dto: CreateAssetDto, @CurrentUser() user: AuthUser) {
    return this.assets.create(dto, user.name);
  }

  /** One new job per site for the selected assets. */
  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('jobs')
  createJobs(@Body() dto: AssetIdsDto, @CurrentUser() user: AuthUser) {
    return this.assets.createJobs(dto.assetIds, user.name);
  }

  /** Log PPM jobs now for assets due within 14 days with no job (the hourly auto-log, on demand). */
  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('auto-log')
  autoLog() {
    return this.assets.autoLogPpm();
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.assets.get(id);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateAssetDto) {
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

  /** The finished form for one service in the asset's history. */
  @Get(':id/certificates/:jobAssetId')
  certificate(@Param('id', ParseIntPipe) id: number, @Param('jobAssetId', ParseIntPipe) jobAssetId: number) {
    return this.assets.certificate(id, jobAssetId);
  }

  @Post(':id/photos')
  addPhotos(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ParseArrayPipe({ items: AssetMediaDto })) files: AssetMediaDto[],
    @CurrentUser() user: AuthUser,
  ) {
    return this.assets.addPhotos(id, files, user.name);
  }

  /** The photo or video itself, so pages can use it as an image source. */
  @Get(':id/photos/:docId')
  async photo(
    @Param('id', ParseIntPipe) id: number,
    @Param('docId', ParseIntPipe) docId: number,
    @Res() res: Response,
  ) {
    const f = await this.assets.photoFile(id, docId);
    res.setHeader('Content-Type', f.type);
    res.setHeader('Cache-Control', 'private, max-age=86400, immutable');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(f.name)}"`);
    res.send(f.body);
  }

  @Delete(':id/photos/:docId')
  deletePhoto(@Param('id', ParseIntPipe) id: number, @Param('docId', ParseIntPipe) docId: number) {
    return this.assets.deletePhoto(id, docId);
  }
}
