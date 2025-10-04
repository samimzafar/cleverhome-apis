// modules/ai-assistant/application/usecases/generate-task-prompts.use-case.ts
import { AIServiceRepository } from '../../domain/repositories/ai-service.repository';
import { AIAssistantEntity } from '../../domain/entities/ai-assistant.entity';

export interface GenerateTaskPromptsRequest {
  systemName: string;
  subsystemName?: string;
}

export interface GenerateTaskPromptsResponse {
  taskPrompts: string[];
  systemName: string;
  subsystemName?: string;
  timestamp: Date;
  modelUsed: string;
  success: boolean;
}

export class GenerateTaskPromptsUseCase {
  constructor(
    private readonly aiServiceRepository: AIServiceRepository,
    private readonly aiAssistant: AIAssistantEntity
  ) {}

  async execute(request: GenerateTaskPromptsRequest): Promise<GenerateTaskPromptsResponse> {
    try {
      // Validate input
      this.validateRequest(request);

      // Build specialized prompt for task suggestions
      const prompt = this.buildTaskPromptsPrompt(request);

      // Generate response via repository
      const aiResponse = await this.aiServiceRepository.generateResponse(
        prompt,
        this.aiAssistant.getModelConfiguration()
      );

      // Parse the response to extract task prompts array
      const taskPrompts = this.parseTaskPrompts(aiResponse.content);

      return {
        taskPrompts,
        systemName: request.systemName,
        subsystemName: request.subsystemName,
        timestamp: aiResponse.timestamp,
        modelUsed: aiResponse.modelUsed,
        success: true
      };
    } catch (error) {
      throw new Error(`Failed to generate task prompts: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private validateRequest(request: GenerateTaskPromptsRequest): void {
    if (!request.systemName || request.systemName.trim().length === 0) {
      throw new Error('System name cannot be empty');
    }
    if (request.systemName.length > 100) {
      throw new Error('System name exceeds maximum length of 100 characters');
    }
    if (request.subsystemName && request.subsystemName.length > 100) {
      throw new Error('Subsystem name exceeds maximum length of 100 characters');
    }
  }

  private buildTaskPromptsPrompt(request: GenerateTaskPromptsRequest): string {
    const subsystemContext = request.subsystemName 
      ? ` - ${request.subsystemName}`
      : '';

    return `\n\nHuman: You are the Clever Home Assistant, specialized in home maintenance and task management.

TASK: Generate task prompts for the following home system.

System: "${request.systemName}"${subsystemContext}

REQUIREMENTS:
1. Return ONLY a JSON array of strings (no other text or explanation)
2. Generate 5-8 task prompts maximum
3. Each prompt should be a brief, clear task description (2-8 words)
4. Focus on common maintenance, inspection, cleaning, or replacement tasks
5. Tasks should be realistic and actionable for homeowners
6. Consider both preventive maintenance and seasonal tasks
7. Use standard terminology that homeowners would understand

RESPONSE FORMAT:
["Task prompt 1", "Task prompt 2", "Task prompt 3", ...]

Examples:
- For "HVAC System - Central AC": ["Change air filter", "Clean outdoor unit", "Check thermostat settings", "Inspect ductwork", "Schedule professional tune-up"]
- For "Plumbing System - Faucets": ["Check for leaks", "Clean faucet aerators", "Test water pressure", "Lubricate handles", "Replace worn washers"]
- For "Electrical System": ["Test GFCI outlets", "Check circuit breakers", "Inspect electrical cords", "Replace light bulbs", "Clean light fixtures"]

Generate task prompts for: "${request.systemName}"${subsystemContext}

\n\nAssistant:`;
  }

  private parseTaskPrompts(response: string): string[] {
    try {
      // Clean the response - remove any markdown formatting or extra text
      const cleanResponse = response.trim()
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .replace(/^[^[\{]*/, '') // Remove text before JSON
        .replace(/[^}\]]*$/, ''); // Remove text after JSON

      // Try to parse as JSON array
      const parsed = JSON.parse(cleanResponse);
      
      if (Array.isArray(parsed)) {
        // Ensure we have strings and limit to 8 prompts
        const prompts = parsed
          .filter(item => typeof item === 'string' && item.trim().length > 0)
          .map(item => item.trim())
          .slice(0, 8);
        
        if (prompts.length === 0) {
          throw new Error('No valid task prompts found in response');
        }
        
        return prompts;
      } else {
        throw new Error('Response is not an array');
      }
    } catch (error) {
      // Fallback: try to extract prompts from a more natural language response
      return this.extractPromptsFromText(response);
    }
  }

  private extractPromptsFromText(text: string): string[] {
    // Fallback method to extract prompts from natural language
    const lines = text.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);

    const prompts: string[] = [];
    
    for (const line of lines) {
      // Look for bullet points, numbers, or dashes
      const match = line.match(/^[\d\-\*\•]\s*(.+)$/) || [null, line];
      if (match[1] && match[1].length > 0 && match[1].length <= 100) {
        prompts.push(match[1].trim());
      }
      
      if (prompts.length >= 8) break;
    }

    // If still no prompts, provide defaults
    if (prompts.length === 0) {
      return ["Regular maintenance check", "Visual inspection", "Clean components"];
    }

    return prompts.slice(0, 8);
  }
}