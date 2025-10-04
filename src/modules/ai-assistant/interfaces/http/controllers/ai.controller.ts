// modules/ai-assistant/interfaces/http/controllers/ai.controller.ts (Updated with new methods)
import { Request, Response } from 'express';
import { GenerateAIResponseUseCase } from '../../../application/usecases/generate-ai-response.use-case';
import { GenerateShoppingItemsUseCase } from '../../../application/usecases/generate-shopping-items.usecase';
import { GenerateTaskPromptsUseCase } from '../../../application/usecases/generate-task-prompts.usecase';
import { GenerateTaskDetailsUseCase } from '../../../application/usecases/generate-task-details.usecase';
import { HealthCheckAIUseCase } from '../../../application/usecases/health-check.use-case';
import { 
  AIResponseDto as ImportedAIResponseDto, 
  GenerateAIRequestDto, 
  GenerateShoppingItemsRequestDto, 
  GenerateTaskPromptsRequestDto,
  GenerateTaskDetailsRequestDto,
  HealthCheckDto, 
  ShoppingItemsResponseDto,
  TaskPromptsResponseDto,
  TaskDetailsResponseDto
} from '../dtos/ai-request.dto';

export class AIController {
  constructor(
    private readonly generateAIResponseUseCase: GenerateAIResponseUseCase,
    private readonly generateShoppingItemsUseCase: GenerateShoppingItemsUseCase,
    private readonly generateTaskPromptsUseCase: GenerateTaskPromptsUseCase,
    private readonly generateTaskDetailsUseCase: GenerateTaskDetailsUseCase,
    private readonly healthCheckAIUseCase: HealthCheckAIUseCase
  ) {}

  // Existing methods...
  async generateResponse(req: Request, res: Response): Promise<void> {
    try {
      const dto: GenerateAIRequestDto = req.body;
      
      if (!dto.userInput || typeof dto.userInput !== 'string') {
        res.status(400).json({ 
          success: false,
          error: 'userInput is required and must be a string'
        });
        return;
      }

      const result = await this.generateAIResponseUseCase.execute({
        userInput: dto.userInput,
        contextOverride: dto.contextOverride
      });

      const response: ImportedAIResponseDto = {
        response: result.response,
        timestamp: result.timestamp.toISOString(),
        modelUsed: result.modelUsed,
        success: result.success
      };

      res.status(200).json({
        success: true,
        data: response
      });
    } catch (error) {
      console.error('AI Controller error:', error);
      res.status(500).json({ 
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  async generateShoppingItems(req: Request, res: Response): Promise<void> {
    try {
      const dto: GenerateShoppingItemsRequestDto = req.body;
      
      if (!dto.taskName || typeof dto.taskName !== 'string') {
        res.status(400).json({ 
          success: false,
          error: 'taskName is required and must be a string'
        });
        return;
      }

      const result = await this.generateShoppingItemsUseCase.execute({
        taskName: dto.taskName,
        systemType: dto.systemType,
        subsystemType: dto.subsystemType
      });

      const response: ShoppingItemsResponseDto = {
        items: result.items,
        taskName: result.taskName,
        timestamp: result.timestamp.toISOString(),
        modelUsed: result.modelUsed,
        success: result.success
      };

      res.status(200).json({
        success: true,
        data: response
      });
    } catch (error) {
      console.error('Shopping Items Controller error:', error);
      res.status(500).json({ 
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  // New methods for Task Suggestion APIs
  async generateTaskPrompts(req: Request, res: Response): Promise<void> {
    try {
      const dto: GenerateTaskPromptsRequestDto = req.body;
      
      if (!dto.systemName || typeof dto.systemName !== 'string') {
        res.status(400).json({ 
          success: false,
          error: 'systemName is required and must be a string'
        });
        return;
      }

      const result = await this.generateTaskPromptsUseCase.execute({
        systemName: dto.systemName,
        subsystemName: dto.subsystemName
      });

      const response: TaskPromptsResponseDto = {
        taskPrompts: result.taskPrompts,
        systemName: result.systemName,
        subsystemName: result.subsystemName,
        timestamp: result.timestamp.toISOString(),
        modelUsed: result.modelUsed,
        success: result.success
      };

      res.status(200).json({
        success: true,
        data: response
      });
    } catch (error) {
      console.error('Task Prompts Controller error:', error);
      res.status(500).json({ 
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  async generateTaskDetails(req: Request, res: Response): Promise<void> {
    try {
      const dto: GenerateTaskDetailsRequestDto = req.body;
      
      if (!dto.taskPrompt || typeof dto.taskPrompt !== 'string') {
        res.status(400).json({ 
          success: false,
          error: 'taskPrompt is required and must be a string'
        });
        return;
      }

      const result = await this.generateTaskDetailsUseCase.execute({
        taskPrompt: dto.taskPrompt,
        systemName: dto.systemName,
        subsystemName: dto.subsystemName
      });

      const response: TaskDetailsResponseDto = {
        taskDetail: {
          title: result.taskDetail.title,
          repeatType: result.taskDetail.repeatType,
          repeatDetails: result.taskDetail.repeatDetails,
          reason: result.taskDetail.reason
        },
        originalPrompt: result.originalPrompt,
        timestamp: result.timestamp.toISOString(),
        modelUsed: result.modelUsed,
        success: result.success
      };

      res.status(200).json({
        success: true,
        data: response
      });
    } catch (error) {
      console.error('Task Details Controller error:', error);
      res.status(500).json({ 
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.healthCheckAIUseCase.execute();
      
      const response: HealthCheckDto = {
        aiService: result.aiService,
        timestamp: result.timestamp.toISOString(),
        status: result.status
      };

      const statusCode = result.status === 'healthy' ? 200 : 503;
      res.status(statusCode).json({
        success: true,
        data: response
      });
    } catch (error) {
      console.error('AI Health check error:', error);
      res.status(503).json({ 
        success: false,
        data: {
          aiService: false,
          timestamp: new Date().toISOString(),
          status: 'unhealthy' as const
        }
      });
    }
  }
}