// src/interfaces/controllers/system.controller.ts
import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { CreateSystemUseCase } from '../../../application/usecases/create-system.usecase';
import { GetAllSystemsUseCase } from '../../../application/usecases/get-system.usecase';
import { GetSubSystemsBySystemUseCase } from '../../../application/usecases/get-subsystem.usecase';
import { CreateSubSystemUseCase } from '../../../application/usecases/create-subsystem.usecase';
import { createSystemSchema } from '../dtos/system.dto';
import { createSubSystemSchema } from '../dtos/sub-system.dto';

export class SystemController {
  constructor(
    private createSystemUseCase: CreateSystemUseCase,
    private getAllSystemsUseCase: GetAllSystemsUseCase,
    private createSubSystemUseCase: CreateSubSystemUseCase,
    private getSubSystemsBySystemUseCase: GetSubSystemsBySystemUseCase
  ) {}

  async createSystem(req: Request, res: Response): Promise<void> {
    try {
      const validatedData = createSystemSchema.parse(req.body);
      const system = await this.createSystemUseCase.execute(validatedData);

      res.status(201).json({
        status: 'success',
        data: system,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({
          status: 'error',
          message: 'Validation failed',
          errors: error.errors,
        });
        return;
      }

      res.status(500).json({
        status: 'error',
        message: 'Failed to create system',
      });
    }
  }

  async getAllSystems(req: Request, res: Response): Promise<void> {
    try {
      const systems = await this.getAllSystemsUseCase.execute();
      
      res.status(200).json({
        status: 'success',
        data: systems,
      });
    } catch (error) {
      res.status(500).json({
        status: 'error',
        message: 'Failed to fetch systems',
      });
    }
  }

  async createSubSystem(req: Request, res: Response): Promise<void> {
    try {
      const { systemId } = req.params;
      const validatedBody = createSubSystemSchema.parse(req.body);
      const validatedData = {
        ...validatedBody,
        systemId  // Add systemId from URL params
      };
      
      const subSystem = await this.createSubSystemUseCase.execute(validatedData);

      res.status(201).json({
        status: 'success',
        data: subSystem,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({
          status: 'error',
          message: 'Validation failed',
          errors: error.errors,
        });
        return;
      }

      if (error instanceof Error && error.message === 'System not found') {
        res.status(404).json({
          status: 'error',
          message: 'System not found',
        });
        return;
      }

      res.status(500).json({
        status: 'error',
        message: 'Failed to create subsystem',
      });
    }
  }

  async getSubSystemsBySystem(req: Request, res: Response): Promise<void> {
    try {
      const { systemId } = req.params;
      
      if (!systemId) {
        res.status(400).json({
          status: 'error',
          message: 'System ID is required',
        });
        return;
      }
  
      const subSystems = await this.getSubSystemsBySystemUseCase.execute(systemId);
      
      res.status(200).json({
        status: 'success',
        data: subSystems,
      });
    } catch (error) {
      res.status(500).json({
        status: 'error',
        message: 'Failed to fetch subsystems',
      });
    }
  }
}