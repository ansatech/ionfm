import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { AddActivityDto } from './dto/add-activity.dto';
import { AddMaterialDto } from './dto/add-material.dto';
import { BulkStatusDto } from './dto/bulk-status.dto';
import { CreateJobDto } from './dto/create-job.dto';
import { JobQueryDto } from './dto/job-query.dto';
import { RaisePoDto } from './dto/raise-po.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { JobsService } from './jobs.service';

@UseGuards(JwtAuthGuard)
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  list(@Query() query: JobQueryDto) {
    return this.jobs.list(query);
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

  @Post('bulk-status')
  bulkStatus(@Body() dto: BulkStatusDto, @CurrentUser() user: AuthUser) {
    return this.jobs.bulkStatus(dto, user.name);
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
}
