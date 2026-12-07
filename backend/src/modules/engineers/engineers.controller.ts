import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateAbsenceDto } from './dto/create-absence.dto';
import { CreateEngineerDto } from './dto/create-engineer.dto';
import { UpdateEngineerDto } from './dto/update-engineer.dto';
import { EngineersService } from './engineers.service';

@UseGuards(JwtAuthGuard)
@Controller('engineers')
export class EngineersController {
  constructor(private readonly engineers: EngineersService) {}

  @Get()
  list(@Query('subcontractors') subcontractors?: string) {
    return this.engineers.list(subcontractors);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.engineers.get(id);
  }

  @Post()
  create(@Body() dto: CreateEngineerDto) {
    return this.engineers.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateEngineerDto) {
    return this.engineers.update(id, dto);
  }

  @Post(':id/absences')
  addAbsence(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateAbsenceDto) {
    return this.engineers.addAbsence(id, dto);
  }

  @Delete(':id/absences/:absenceId')
  removeAbsence(
    @Param('id', ParseIntPipe) id: number,
    @Param('absenceId', ParseIntPipe) absenceId: number,
  ) {
    return this.engineers.removeAbsence(id, absenceId);
  }
}
