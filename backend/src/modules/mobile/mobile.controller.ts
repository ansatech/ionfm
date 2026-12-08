import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { MobileService } from './mobile.service';

@UseGuards(JwtAuthGuard)
@Controller('mobile')
export class MobileController {
  constructor(private readonly mobile: MobileService) {}

  @Get('engineers')
  listEngineers() {
    return this.mobile.listEngineers();
  }

  @Get('schedule')
  getSchedule(
    @CurrentUser() user: AuthUser,
    @Query('date') date?: string,
    @Query('engineerId') engineerId?: string,
  ) {
    return this.mobile.getSchedule(user.id, date, engineerId ? Number(engineerId) : undefined);
  }

  @Post('visits/:visitId/travel')
  startTravel(
    @Param('visitId', ParseIntPipe) visitId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.mobile.startTravel(visitId, user.name);
  }

  @Post('visits/:visitId/arrive')
  arriveOnSite(
    @Param('visitId', ParseIntPipe) visitId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.mobile.arriveOnSite(visitId, user.name);
  }

  @Post('visits/:visitId/complete')
  completeVisit(
    @Param('visitId', ParseIntPipe) visitId: number,
    @Body()
    body: {
      outcome: string;
      workCarriedOut: string;
      officeOnlyNote?: string;
      partsNeeded?: string;
      customerName?: string;
      customerSigUrl?: string;
      engineerSigUrl?: string;
    },
    @CurrentUser() user: AuthUser,
  ) {
    return this.mobile.completeVisit(visitId, body, user.name);
  }

  @Post('visits/:visitId/reopen')
  reopenVisit(
    @Param('visitId', ParseIntPipe) visitId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.mobile.reopenVisit(visitId, user.name);
  }

  @Post('jobs/:jobId/assets/:assetId/form')
  saveAssetForm(
    @Param('jobId', ParseIntPipe) jobId: number,
    @Param('assetId', ParseIntPipe) assetId: number,
    @Body()
    body: {
      answers: (string | null)[];
      condition: string;
      remedialNotes?: string;
    },
    @CurrentUser() user: AuthUser,
  ) {
    return this.mobile.saveAssetForm(jobId, assetId, body, user.name);
  }

  @Post('jobs/:jobId/materials')
  addMaterials(
    @Param('jobId', ParseIntPipe) jobId: number,
    @Body()
    body: {
      engineerId?: number;
      items: {
        kind: 'van' | 'app';
        description: string;
        qty: number;
        unitCost: number;
        stockItemId?: number;
      }[];
    },
    @CurrentUser() user: AuthUser,
  ) {
    return this.mobile.addMaterials(jobId, body, user.name);
  }

  @Post('jobs/:jobId/po')
  raisePo(
    @Param('jobId', ParseIntPipe) jobId: number,
    @Body()
    body: {
      supplier: string;
      deliveryType: 'Collection' | 'Delivery';
      notes?: string;
      items: { description: string; qty: number; unitCost: number }[];
    },
    @CurrentUser() user: AuthUser,
  ) {
    return this.mobile.raisePo(jobId, body, user.name);
  }

  @Get('clients')
  listClients() {
    return this.mobile.listClients();
  }

  @Get('me')
  getMe(
    @CurrentUser() user: AuthUser,
    @Query('engineerId') engineerId?: string,
  ) {
    return this.mobile.getMe(user.id, engineerId ? Number(engineerId) : undefined);
  }
}
