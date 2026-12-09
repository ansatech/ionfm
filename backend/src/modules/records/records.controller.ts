import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import {
  CreateRecordContactDto,
  CreateRecordDocumentDto,
  UpdateRecordContactDto,
  UpdateRecordDocumentDto,
} from './dto/records.dto';
import { RecordsService } from './records.service';

/** Staff and subcontractor records (contracts, insurance, bank letters) are for directors and office only. */
const PEOPLE = ['engineer', 'subcontractor'];
function guardPeople(entityType: string, user: AuthUser) {
  if (PEOPLE.includes(entityType) && user?.role !== 'DIRECTOR' && user?.role !== 'OFFICE')
    throw new ForbiddenException('Only directors and office can see staff and subcontractor records');
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DIRECTOR, UserRole.OFFICE)
@Controller('records')
export class RecordsController {
  constructor(private readonly records: RecordsService) {}

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE, UserRole.ENGINEER, UserRole.SUBCONTRACTOR)
  @Get('engineer-docs')
  listEngineerDocs() {
    return this.records.listEngineerDocuments();
  }

  @Patch('contacts/:id')
  updateContact(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRecordContactDto) {
    return this.records.updateContact(id, dto);
  }

  @Delete('contacts/:id')
  deleteContact(@Param('id', ParseIntPipe) id: number) {
    return this.records.deleteContact(id);
  }

  @Patch('documents/:id')
  updateDocument(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRecordDocumentDto) {
    return this.records.updateDocument(id, dto);
  }

  @Delete('documents/:id')
  deleteDocument(@Param('id', ParseIntPipe) id: number) {
    return this.records.deleteDocument(id);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE, UserRole.ENGINEER, UserRole.SUBCONTRACTOR)
  @Get(':entityType/:entityId/contacts')
  listContacts(
    @Param('entityType') entityType: string,
    @Param('entityId', ParseIntPipe) entityId: number,
    @CurrentUser() user: AuthUser,
  ) {
    guardPeople(entityType, user);
    return this.records.listContacts(entityType, entityId);
  }

  @Post(':entityType/:entityId/contacts')
  createContact(
    @Param('entityType') entityType: string,
    @Param('entityId', ParseIntPipe) entityId: number,
    @Body() dto: CreateRecordContactDto,
    @CurrentUser() user: AuthUser,
  ) {
    guardPeople(entityType, user);
    return this.records.createContact(entityType, entityId, dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE, UserRole.ENGINEER, UserRole.SUBCONTRACTOR)
  @Get(':entityType/:entityId/documents')
  listDocuments(
    @Param('entityType') entityType: string,
    @Param('entityId', ParseIntPipe) entityId: number,
    @CurrentUser() user: AuthUser,
  ) {
    guardPeople(entityType, user);
    return this.records.listDocuments(entityType, entityId);
  }

  @Post(':entityType/:entityId/documents')
  createDocument(
    @Param('entityType') entityType: string,
    @Param('entityId', ParseIntPipe) entityId: number,
    @Body() dto: CreateRecordDocumentDto,
    @CurrentUser() user: AuthUser,
  ) {
    guardPeople(entityType, user);
    return this.records.createDocument(entityType, entityId, dto, user.name);
  }
}
