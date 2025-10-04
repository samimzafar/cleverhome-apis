// modules/ai-assistant/application/health-check-ai.usecase.ts
import { AIServiceRepository } from '../../domain/repositories/ai-service.repository';

export interface HealthCheckAIResponse {
  aiService: boolean;
  timestamp: Date;
  status: 'healthy' | 'unhealthy';
}

export class HealthCheckAIUseCase {
  constructor(private readonly aiServiceRepository: AIServiceRepository) {}

  async execute(): Promise<HealthCheckAIResponse> {
    const timestamp = new Date();
    
    try {
      const aiServiceHealthy = await this.aiServiceRepository.isHealthy();
      
      return {
        aiService: aiServiceHealthy,
        timestamp,
        status: aiServiceHealthy ? 'healthy' : 'unhealthy'
      };
    } catch (error) {
      return {
        aiService: false,
        timestamp,
        status: 'unhealthy'
      };
    }
  }
}
