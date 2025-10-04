// modules/ai-assistant/domain/repositories/ai-service.repository.ts
import { AIResponseEntity } from '../entities/ai-response.entity';
import { ModelConfiguration } from '../entities/model-configuration.entity';

export interface AIServiceRepository {
  generateResponse(prompt: string, config: ModelConfiguration): Promise<AIResponseEntity>;
  isHealthy(): Promise<boolean>;
}