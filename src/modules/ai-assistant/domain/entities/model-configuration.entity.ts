// modules/ai-assistant/domain/entities/model-configuration.entity.ts
export class ModelConfiguration {
  constructor(
    public readonly modelId: string,
    public readonly maxTokens: number = 800,
    public readonly temperature: number = 0.7,
    public readonly topK: number = 250,
    public readonly topP: number = 0.9,
    public readonly stopSequences: string[] = ["\n\nHuman:"]
  ) {
    this.validateConfiguration();
  }

  private validateConfiguration(): void {
    if (this.temperature < 0 || this.temperature > 1) {
      throw new Error('Temperature must be between 0 and 1');
    }
    if (this.maxTokens <= 0) {
      throw new Error('Max tokens must be positive');
    }
  }
}