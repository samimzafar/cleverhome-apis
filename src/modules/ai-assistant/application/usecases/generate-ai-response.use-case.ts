// modules/ai-assistant/application/generate-ai-response.usecase.ts
import { AIServiceRepository } from '../../domain/repositories/ai-service.repository';
import { AIAssistantEntity } from '../../domain/entities/ai-assistant.entity';

export interface GenerateAIResponseRequest {
  userInput: string;
  contextOverride?: string;
}

export interface GenerateAIResponseResponse {
  response: string;
  timestamp: Date;
  modelUsed: string;
  success: boolean;
}

export class GenerateAIResponseUseCase {
  constructor(
    private readonly aiServiceRepository: AIServiceRepository,
    private readonly aiAssistant: AIAssistantEntity
  ) {}

  async execute(request: GenerateAIResponseRequest): Promise<GenerateAIResponseResponse> {
    try {
      // Validate input using domain entity
      this.aiAssistant.validateUserInput(request.userInput);

      // Build prompt using domain logic
      const prompt = this.aiAssistant.buildPrompt(request.userInput, request.contextOverride);

      // Generate response via repository
      const aiResponse = await this.aiServiceRepository.generateResponse(
        prompt,
        this.aiAssistant.getModelConfiguration()
      );

      return {
        response: aiResponse.content,
        timestamp: aiResponse.timestamp,
        modelUsed: aiResponse.modelUsed,
        success: true
      };
    } catch (error) {
      throw new Error(`Failed to generate AI response: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}
