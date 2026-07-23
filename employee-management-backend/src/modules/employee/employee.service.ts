import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, WhereOptions, Order } from 'sequelize';
import { Employee } from './employee.model';
import { Department } from '../department/department.model';
import { EmployeeQueryDto } from './dto/employee-query.dto';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';

@Injectable()
export class EmployeeService {
  constructor(
    @InjectModel(Employee)
    private readonly employeeModel: typeof Employee,
  ) {}

  async findAll(query: EmployeeQueryDto): Promise<{
    data: Array<Record<string, any>>;
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;

    const where: WhereOptions = {};

    if (query.keyword) {
      where[Op.or as any] = [
        { employee_code: { [Op.iLike]: `%${query.keyword}%` } },
        { first_name: { [Op.iLike]: `%${query.keyword}%` } },
        { last_name: { [Op.iLike]: `%${query.keyword}%` } },
        { email: { [Op.iLike]: `%${query.keyword}%` } },
      ];
    }

    if (query.department) {
      where['department_id'] = query.department;
    }

    const direction = query.sortDirection === 'DESC' ? 'DESC' : 'ASC';
    const order: Order | undefined = query.sortBy
      ? [[query.sortBy, direction]]
      : undefined;

    const { rows, count } = await this.employeeModel.findAndCountAll({
      where,
      order,
      limit: pageSize,
      offset: (page - 1) * pageSize,
      include: [{ model: Department, attributes: ['id', 'name'] }],
    });

    const data = rows.map((row) => {
      const { department, ...rest } = row.toJSON() as any;
      return {
        ...rest,
        department_name: department?.name ?? null,
      };
    });

    return {
      data,
      pagination: {
        page,
        pageSize,
        total: count,
        totalPages: Math.ceil(count / pageSize),
      },
    };
  }

  async getStats(): Promise<{
    total: number;
    active: number;
    inactive: number;
  }> {
    const total = await this.employeeModel.count();
    const active = await this.employeeModel.count({ where: { status: 1 } });
    const inactive = total - active;

    return { total, active, inactive };
  }

  findById(id: string): Promise<Employee | null> {
    return this.employeeModel.findByPk(id);
  }

  create(dto: CreateEmployeeDto): Promise<Employee> {
    return this.employeeModel.create(dto as any);
  }

  async update(id: string, dto: UpdateEmployeeDto): Promise<Employee | null> {
    const employee = await this.employeeModel.findByPk(id);

    if (!employee) {
      return null;
    }

    await employee.update(dto as any);
    return employee;
  }

  async remove(id: string): Promise<boolean> {
    const employee = await this.employeeModel.findByPk(id);

    if (!employee) {
      return false;
    }

    await employee.destroy();
    return true;
  }
}
