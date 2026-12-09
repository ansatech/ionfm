import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { AddActivityDto } from './dto/add-activity.dto';
import { AddAttachmentDto, UpdateAttachmentDto } from './dto/add-attachment.dto';
import { AddMaterialDto } from './dto/add-material.dto';
import { BulkStatusDto } from './dto/bulk-status.dto';
import { CreateCostLineDto, ReorderCostLinesDto, UpdateCostLineDto } from './dto/cost-line.dto';
import { CreateJobDto } from './dto/create-job.dto';
import { SyncJobAssetsDto, UpdateJobAssetDto } from './dto/job-asset.dto';
import { JobQueryDto } from './dto/job-query.dto';
import { ParseWoDto } from './dto/parse-wo.dto';
import { QuoteAcceptDto, QuoteChaseDto, QuoteSentDto } from './dto/quote.dto';
import { RaisePoDto } from './dto/raise-po.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { CreateVisitDto, MoveVisitsDto, UpdateVisitDto } from './dto/visit.dto';
import { JobsService } from './jobs.service';
import { WorksOrderService } from './works-order/works-order.service';

@UseGuards(JwtAuthGuard)
@Controller('jobs')
export class JobsController {
  constructor(
    private readonly jobs: JobsService,
    private readonly worksOrders: WorksOrderService,
  ) {}

  @Get()
  list(@Query() query: JobQueryDto) {
    return this.jobs.list(query);
  }

  @Get('quotes')
  quotes() {
    return this.jobs.listQuotes();
  }

  @Get('visits/schedule')
  schedule(@Query('from') from?: string, @Query('to') to?: string) {
    return this.jobs.schedule(from, to);
  }

  @Get('visits/list')
  listVisits(
    @Query('date') date?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('engineerId') engineerId?: string,
    @Query('unreviewed') unreviewed?: string,
  ) {
    return this.jobs.listVisits({ date, from, to, engineerId, unreviewed });
  }

  @Post('visits/move')
  moveVisits(@Body() dto: MoveVisitsDto, @CurrentUser() user: AuthUser) {
    return this.jobs.moveVisits(dto, user.name);
  }

  @Post('parse-wo')
  parseWo(@Body() dto: ParseWoDto) {
    return this.worksOrders.read(dto);
  }

  @Post('bulk-status')
  bulkStatus(@Body() dto: BulkStatusDto, @CurrentUser() user: AuthUser) {
    return this.jobs.bulkStatus(dto, user.name);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.jobs.get(id);
  }

  @Post()
  create(@Body() dto: CreateJobDto, @CurrentUser() user: AuthUser) {
    return this.jobs.create(dto, user.name);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateJobDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.update(id, dto, user.name);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.jobs.deleteJob(id);
  }

  @Post(':id/quote/sent')
  quoteSent(@Param('id', ParseIntPipe) id: number, @Body() dto: QuoteSentDto, @CurrentUser() user: AuthUser) {
    return this.jobs.quoteSent(id, dto, user.name);
  }

  @Post(':id/quote/chase')
  quoteChase(@Param('id', ParseIntPipe) id: number, @Body() dto: QuoteChaseDto, @CurrentUser() user: AuthUser) {
    return this.jobs.quoteChase(id, dto, user.name);
  }

  @Post(':id/quote/accept')
  quoteAccept(@Param('id', ParseIntPipe) id: number, @Body() dto: QuoteAcceptDto, @CurrentUser() user: AuthUser) {
    return this.jobs.quoteAccept(id, dto, user.name);
  }

  @Post(':id/activities')
  addActivity(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddActivityDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.addActivity(id, dto.message, user.name);
  }

  @Post(':id/materials')
  addMaterial(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddMaterialDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.addMaterial(id, dto, user.name);
  }

  @Post(':id/purchase-orders')
  raisePo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RaisePoDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.raisePo(id, dto, user.name);
  }

  @Post(':id/attachments')
  addAttachment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddAttachmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.addAttachment(id, dto, user.name);
  }

  @Patch(':id/attachments/:attachmentId')
  updateAttachment(
    @Param('id', ParseIntPipe) id: number,
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @Body() dto: UpdateAttachmentDto,
  ) {
    return this.jobs.updateAttachment(id, attachmentId, dto);
  }

  @Delete(':id/attachments/:attachmentId')
  deleteAttachment(
    @Param('id', ParseIntPipe) id: number,
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.deleteAttachment(id, attachmentId, user.name);
  }

  @Post(':id/visits')
  createVisit(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateVisitDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.createVisit(id, dto, user.name);
  }

  @Patch(':id/visits/:visitId')
  updateVisit(
    @Param('id', ParseIntPipe) id: number,
    @Param('visitId', ParseIntPipe) visitId: number,
    @Body() dto: UpdateVisitDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.updateVisit(id, visitId, dto, user.name);
  }

  @Delete(':id/visits/:visitId')
  deleteVisit(
    @Param('id', ParseIntPipe) id: number,
    @Param('visitId', ParseIntPipe) visitId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.deleteVisit(id, visitId, user.name);
  }

  @Post(':id/cost-lines/reorder')
  reorderCostLines(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReorderCostLinesDto,
  ) {
    return this.jobs.reorderCostLines(id, dto.lineIds);
  }

  @Post(':id/cost-lines')
  addCostLine(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateCostLineDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.addCostLine(id, dto, user.name);
  }

  @Patch(':id/cost-lines/:lineId')
  updateCostLine(
    @Param('id', ParseIntPipe) id: number,
    @Param('lineId', ParseIntPipe) lineId: number,
    @Body() dto: UpdateCostLineDto,
  ) {
    return this.jobs.updateCostLine(id, lineId, dto);
  }

  @Delete(':id/cost-lines/:lineId')
  deleteCostLine(
    @Param('id', ParseIntPipe) id: number,
    @Param('lineId', ParseIntPipe) lineId: number,
    @Query('returnToVan') returnToVan: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.deleteCostLine(id, lineId, returnToVan === 'true', user.name);
  }

  @Post(':id/assets')
  syncJobAssets(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SyncJobAssetsDto,
  ) {
    return this.jobs.syncJobAssets(id, dto.assetIds);
  }

  @Patch(':id/assets/:assetId')
  updateJobAsset(
    @Param('id', ParseIntPipe) id: number,
    @Param('assetId', ParseIntPipe) assetId: number,
    @Body() dto: UpdateJobAssetDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.jobs.updateJobAsset(id, assetId, dto, user.name);
  }
}
