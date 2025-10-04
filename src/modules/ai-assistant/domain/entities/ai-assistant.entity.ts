// src/domain/entities/ai-assistant.entity.ts
import { ModelConfiguration } from './model-configuration.entity';

export class AIAssistantEntity {
  constructor(
    private readonly domainContext: string,
    private readonly modelConfiguration: ModelConfiguration
  ) {}

  getDomainContext(): string {
    return this.domainContext;
  }

  getModelConfiguration(): ModelConfiguration {
    return this.modelConfiguration;
  }

  validateUserInput(input: string): void {
    if (!input || input.trim().length === 0) {
      throw new Error('User input cannot be empty');
    }
    if (input.length > 4000) {
      throw new Error('User input exceeds maximum length');
    }
  }

  buildPrompt(userInput: string, contextOverride?: string): string {
    const context = contextOverride || this.domainContext;
    return `\n\nHuman: ${context}\n\nUser: ${userInput}\n\nAssistant:`;
  }
}

