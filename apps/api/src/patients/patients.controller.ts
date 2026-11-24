import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  Put,
  Query,
  HttpCode,
  HttpStatus,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PatientsService } from './patients.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/types';
import { RoutinesService } from '../routines/routines.service';
import type {
  AccessCodeStatusResponse,
  PatientPhotoResponse,
} from '@symma/shared-types';
import { SearchablePaginationQueryDto } from '../common/pagination/pagination-query.dto';
import {
  PATIENT_PHOTO_UPLOAD_LIMIT_BYTES,
  type UploadedPhoto,
} from './patient-photo';

@Controller('patients')
@UseGuards(JwtAuthGuard)
export class PatientsController {
  constructor(
    private readonly patientsService: PatientsService,
    private readonly routinesService: RoutinesService,
  ) {}

  @Post()
  create(
    @Request() req: AuthenticatedRequest,
    @Body() createPatientDto: CreatePatientDto,
  ) {
    return this.patientsService.create(req.user.userId, createPatientDto);
  }

  @Get()
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query() query: SearchablePaginationQueryDto,
  ) {
    return this.patientsService.findAll(req.user.userId, query);
  }

  @Get(':id')
  findOne(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.patientsService.findOne(req.user.userId, id);
  }

  @Get(':id/routines')
  getPatientRoutines(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.routinesService.findAllByPatient(req.user.userId, id);
  }

  @Patch(':id')
  update(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() updatePatientDto: UpdatePatientDto,
  ) {
    return this.patientsService.update(req.user.userId, id, updatePatientDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    await this.patientsService.remove(req.user.userId, id);
  }

  @Put(':id/photo')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: PATIENT_PHOTO_UPLOAD_LIMIT_BYTES, files: 1 },
    }),
  )
  replacePhoto(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @UploadedFile() photo: UploadedPhoto | undefined,
  ): Promise<PatientPhotoResponse> {
    return this.patientsService.replacePhoto(req.user.userId, id, photo);
  }

  @Delete(':id/photo')
  @HttpCode(HttpStatus.NO_CONTENT)
  removePhoto(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.patientsService.removePhoto(req.user.userId, id);
  }

  @Post(':id/access-code')
  generateAccessCode(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.patientsService.generateAccessCode(req.user.userId, id);
  }

  @Delete(':id/access-code')
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeAccessCode(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.patientsService.revokeAccessCode(req.user.userId, id);
  }

  @Get(':id/access-code/status')
  async hasAccessCode(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<AccessCodeStatusResponse> {
    const hasCode = await this.patientsService.hasAccessCode(
      req.user.userId,
      id,
    );
    return { hasAccessCode: hasCode };
  }
}
