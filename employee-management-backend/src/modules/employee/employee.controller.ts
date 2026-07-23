import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  ValidationPipe,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { EmployeeService } from './employee.service';
import { EmployeeQueryDto } from './dto/employee-query.dto';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';

const validationExceptionFactory = (errors: ValidationError[]) =>
  new HttpException(
    {
      success: false,
      message: 'Validation failed',
      errors: errors.map((error) => ({
        field: error.property,
        message: Object.values(error.constraints ?? {})[0] ?? 'Invalid value',
      })),
    },
    HttpStatus.BAD_REQUEST,
  );

const bodyValidationPipe = new ValidationPipe({
  whitelist: true,
  transform: true,
  exceptionFactory: validationExceptionFactory,
});

const idParamPipe = new ParseUUIDPipe({
  exceptionFactory: () =>
    new HttpException(
      {
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'id', message: 'id must be a UUID' }],
      },
      HttpStatus.BAD_REQUEST,
    ),
});

@Controller('employees')
export class EmployeeController {
  constructor(private readonly employeeService: EmployeeService) {}

  @Get()
  async findAll(
    @Query(new ValidationPipe({ transform: true, whitelist: true }))
    query: EmployeeQueryDto,
  ) {
    const result = await this.employeeService.findAll(query);

    return {
      success: true,
      data: result.data,
      pagination: result.pagination,
    };
  }

  @Get('stats')
  async getStats() {
    const stats = await this.employeeService.getStats();

    return {
      success: true,
      data: stats,
      message: '',
    };
  }

  @Get(':id')
  async findById(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () =>
          new HttpException(
            {
              success: false,
              message: 'Validation failed',
              errors: [{ field: 'id', message: 'id must be a UUID' }],
            },
            HttpStatus.BAD_REQUEST,
          ),
      }),
    )
    id: string,
  ) {
    const employee = await this.employeeService.findById(id);

    if (!employee) {
      throw new HttpException(
        {
          success: false,
          message: 'Employee not found',
          errors: [],
        },
        HttpStatus.NOT_FOUND,
      );
    }

    return {
      success: true,
      data: employee,
      message: '',
    };
  }

  @Post()
  async create(@Body(bodyValidationPipe) dto: CreateEmployeeDto) {
    const employee = await this.employeeService.create(dto);

    return {
      success: true,
      data: employee,
      message: '',
    };
  }

  @Put(':id')
  async update(
    @Param('id', idParamPipe) id: string,
    @Body(bodyValidationPipe) dto: UpdateEmployeeDto,
  ) {
    const employee = await this.employeeService.update(id, dto);

    if (!employee) {
      throw new HttpException(
        {
          success: false,
          message: 'Employee not found',
          errors: [],
        },
        HttpStatus.NOT_FOUND,
      );
    }

    return {
      success: true,
      data: employee,
      message: '',
    };
  }

  @Delete(':id')
  async remove(@Param('id', idParamPipe) id: string) {
    const deleted = await this.employeeService.remove(id);

    if (!deleted) {
      throw new HttpException(
        {
          success: false,
          message: 'Employee not found',
          errors: [],
        },
        HttpStatus.NOT_FOUND,
      );
    }

    return {
      success: true,
      data: null,
      message: '',
    };
  }
}
