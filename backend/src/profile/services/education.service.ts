import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Education } from '../entities/education.entity';
import { CreateEducationDto } from '../dto/education/create-education.dto';
import { UpdateEducationDto } from '../dto/education/update-education.dto';

@Injectable()
export class EducationService {
  constructor(
    @InjectRepository(Education)
    private educationRepository: Repository<Education>,
  ) {}

  async create(
    resumeId: number,
    createEducationDto: CreateEducationDto,
  ): Promise<Education> {
    const education = this.educationRepository.create({
      school_name: createEducationDto.school_name,
      degree: createEducationDto.degree,
      field_of_study_id: createEducationDto.field_of_study_id,
      start_date: new Date(createEducationDto.start_date),
      end_date: createEducationDto.end_date
        ? new Date(createEducationDto.end_date)
        : undefined,
      gpa: createEducationDto.gpa as any,
      location: createEducationDto.location,
      description: createEducationDto.description,
      resume_id: resumeId,
    });
    return this.educationRepository.save(education);
  }

  async findAllByResume(resumeId: number): Promise<Education[]> {
    return this.educationRepository.find({
      where: { resume_id: resumeId },
      relations: ['field_of_study'],
      order: { start_date: 'DESC' },
    });
  }

  async findOne(id: number, resumeId: number): Promise<Education> {
    const education = await this.educationRepository.findOne({
      where: { id, resume_id: resumeId },
    });

    if (!education) {
      throw new NotFoundException(`Education with ID ${id} not found`);
    }

    return education;
  }

  async update(
    id: number,
    resumeId: number,
    updateEducationDto: UpdateEducationDto,
  ): Promise<Education> {
    const education = await this.findOne(id, resumeId);
    Object.assign(education, updateEducationDto);
    return this.educationRepository.save(education);
  }

  async remove(id: number, resumeId: number): Promise<void> {
    const education = await this.findOne(id, resumeId);
    await this.educationRepository.remove(education);
  }
}
