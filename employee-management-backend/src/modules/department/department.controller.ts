import { Controller, Get } from '@nestjs/common';
import { DepartmentService } from './department.service';

@Controller('departments')
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

  @Get()
  async findAll() {
    const departments = await this.departmentService.findAll();

    return {
      success: true,
      data: departments,
      message: '',
    };
  }
}
