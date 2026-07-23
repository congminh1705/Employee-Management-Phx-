import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Department } from './department.model';

@Injectable()
export class DepartmentService {
  constructor(
    @InjectModel(Department)
    private readonly departmentModel: typeof Department,
  ) {}


  findAll(): Promise<Department[]> {
    return this.departmentModel.findAll({
      attributes: ['id', 'name'],
      order: [['name', 'ASC']],
    });
  }
}
