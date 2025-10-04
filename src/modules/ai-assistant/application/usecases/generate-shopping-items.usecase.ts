// modules/ai-assistant/application/usecases/generate-shopping-items.use-case.ts
import { AIServiceRepository } from '../../domain/repositories/ai-service.repository';
import { AIAssistantEntity } from '../../domain/entities/ai-assistant.entity';

export interface GenerateShoppingItemsRequest {
  taskName: string;
  systemType?: string;
  subsystemType?: string;
}

export interface GenerateShoppingItemsResponse {
  items: string[];
  taskName: string;
  timestamp: Date;
  modelUsed: string;
  success: boolean;
}

export class GenerateShoppingItemsUseCase {
  constructor(
    private readonly aiServiceRepository: AIServiceRepository,
    private readonly aiAssistant: AIAssistantEntity
  ) {}

  async execute(request: GenerateShoppingItemsRequest): Promise<GenerateShoppingItemsResponse> {
    try {
      // Validate input
      this.validateRequest(request);

      // Build specialized prompt for shopping items
      const prompt = this.buildShoppingItemsPrompt(request);

      // Generate response via repository
      const aiResponse = await this.aiServiceRepository.generateResponse(
        prompt,
        this.aiAssistant.getModelConfiguration()
      );

      // Parse the response to extract items array
      const items = this.parseShoppingItems(aiResponse.content);

      return {
        items,
        taskName: request.taskName,
        timestamp: aiResponse.timestamp,
        modelUsed: aiResponse.modelUsed,
        success: true
      };
    } catch (error) {
      throw new Error(`Failed to generate shopping items: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private validateRequest(request: GenerateShoppingItemsRequest): void {
    if (!request.taskName || request.taskName.trim().length === 0) {
      throw new Error('Task name cannot be empty');
    }
    if (request.taskName.length > 200) {
      throw new Error('Task name exceeds maximum length of 200 characters');
    }
  }

  private buildShoppingItemsPrompt(request: GenerateShoppingItemsRequest): string {
    const systemContext = request.systemType && request.subsystemType 
      ? `System: ${request.systemType} - ${request.subsystemType}`
      : '';

    return `\n\nHuman: You are the Clever Home Assistant, specialized in home maintenance and task management.

TASK: Generate a shopping list for the following home maintenance task.

Task Name: "${request.taskName}"
${systemContext}

REQUIREMENTS:
1. Return ONLY a JSON array of strings (no other text or explanation)
2. Maximum 10 items
3. Items should be specific, practical, and directly related to the task
4. Include quantities when relevant (e.g., "2 Air Filters 16x25x1", "1 Gallon Paint Primer")
5. Focus on commonly needed materials, tools, or supplies
6. Consider safety items if relevant
7. Use standard product names that are easily found in stores

RESPONSE FORMAT:
["Item 1", "Item 2", "Item 3", ...]

Examples:
- For "Change Air Filter": ["1 Air Filter 16x25x1", "Screwdriver", "Flashlight"]
- For "Paint Living Room": ["1 Gallon Interior Paint", "Paint Roller", "Paint Brushes", "Drop Cloth", "Painter's Tape", "Paint Tray"]

Generate shopping items for: "${request.taskName}"

\n\nAssistant:`;
  }

  private parseShoppingItems(response: string): string[] {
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
        // Ensure we have strings and limit to 10 items
        const items = parsed
          .filter(item => typeof item === 'string' && item.trim().length > 0)
          .map(item => item.trim())
          .slice(0, 10);
        
        if (items.length === 0) {
          throw new Error('No valid items found in response');
        }
        
        return items;
      } else {
        throw new Error('Response is not an array');
      }
    } catch (error) {
      // Fallback: try to extract items from a more natural language response
      return this.extractItemsFromText(response);
    }
  }

  private extractItemsFromText(text: string): string[] {
    // Fallback method to extract items from natural language
    const lines = text.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);

    const items: string[] = [];
    
    for (const line of lines) {
      // Look for bullet points, numbers, or dashes
      const match = line.match(/^[\d\-\*\•]\s*(.+)$/) || [null, line];
      if (match[1] && match[1].length > 0) {
        items.push(match[1].trim());
      }
      
      if (items.length >= 10) break;
    }

    // If still no items, provide a default response
    if (items.length === 0) {
      return ["Please consult hardware store for specific materials"];
    }

    return items.slice(0, 10);
  }
}
