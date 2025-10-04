// modules/ai-assistant/domain/entities/ai-response.entity.ts
export class AIResponseEntity {
  constructor(
    public readonly content: string,
    public readonly timestamp: Date,
    public readonly modelUsed: string,
    public readonly tokenCount?: number
  ) {}

  isEmpty(): boolean {
    return !this.content || this.content.trim().length === 0;
  }
}