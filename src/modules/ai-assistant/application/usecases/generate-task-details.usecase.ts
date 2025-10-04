// modules/ai-assistant/application/usecases/generate-task-details.use-case.ts
import { AIServiceRepository } from '../../domain/repositories/ai-service.repository';
import { AIAssistantEntity } from '../../domain/entities/ai-assistant.entity';

export type RepeatType = 'daily' | 'weekly' | 'weekdays' | 'custom';

export interface TaskDetail {
  title: string;
  repeatType: RepeatType;
  repeatDetails?: {
    dayOfWeek?: string; // For weekly tasks
    customDays?: string[]; // For custom tasks
    intervalWeeks?: number; // For custom tasks (every 1, 2, 3... weeks)
  };
  reason: string;
}

export interface GenerateTaskDetailsRequest {
  taskPrompt: string;
  systemName?: string;
  subsystemName?: string;
}

export interface GenerateTaskDetailsResponse {
  taskDetail: TaskDetail;
  originalPrompt: string;
  timestamp: Date;
  modelUsed: string;
  success: boolean;
}

export class GenerateTaskDetailsUseCase {
  constructor(
    private readonly aiServiceRepository: AIServiceRepository,
    private readonly aiAssistant: AIAssistantEntity
  ) {}

  async execute(request: GenerateTaskDetailsRequest): Promise<GenerateTaskDetailsResponse> {
    try {
      // Validate input
      this.validateRequest(request);

      // Build specialized prompt for task details
      const prompt = this.buildTaskDetailsPrompt(request);

      // Generate response via repository
      const aiResponse = await this.aiServiceRepository.generateResponse(
        prompt,
        this.aiAssistant.getModelConfiguration()
      );

      // Parse the response to extract task details
      const taskDetail = this.parseTaskDetails(aiResponse.content);

      return {
        taskDetail,
        originalPrompt: request.taskPrompt,
        timestamp: aiResponse.timestamp,
        modelUsed: aiResponse.modelUsed,
        success: true
      };
    } catch (error) {
      throw new Error(`Failed to generate task details: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private validateRequest(request: GenerateTaskDetailsRequest): void {
    if (!request.taskPrompt || request.taskPrompt.trim().length === 0) {
      throw new Error('Task prompt cannot be empty');
    }
    if (request.taskPrompt.length > 200) {
      throw new Error('Task prompt exceeds maximum length of 200 characters');
    }
  }

  private buildTaskDetailsPrompt(request: GenerateTaskDetailsRequest): string {
    const systemContext = request.systemName && request.subsystemName 
      ? `System: ${request.systemName} - ${request.subsystemName}`
      : request.systemName 
        ? `System: ${request.systemName}`
        : '';

    return `\n\nHuman: You are the Clever Home Assistant, specialized in home maintenance and task scheduling.

TASK: Generate task details for the following task prompt.

Task Prompt: "${request.taskPrompt}"
${systemContext}

REQUIREMENTS:
1. Return ONLY a JSON object (no other text or explanation)
2. Provide a proper task title (more descriptive than the prompt)
3. Suggest the most appropriate repeat pattern
4. Provide a brief 2-line reason for the suggested repeat pattern

REPEAT TYPE OPTIONS:
- "daily" - For tasks that should be done every day
- "weekly" - For tasks that should be done weekly on a specific day
- "weekdays" - For tasks that should be done Monday through Friday
- "custom" - For tasks with specific days or intervals

RESPONSE FORMAT:
{
  "title": "Descriptive task title",
  "repeatType": "daily|weekly|weekdays|custom",
  "repeatDetails": {
    "dayOfWeek": "Monday|Tuesday|...|Sunday", // Only for weekly
    "customDays": ["Monday", "Wednesday", "Friday"], // Only for custom
    "intervalWeeks": 2 // Only for custom (every 1, 2, 3... weeks)
  },
  "reason": "Brief explanation in exactly two lines explaining why this repeat pattern is recommended for this specific task."
}

Examples:
{
  "title": "Replace HVAC Air Filter",
  "repeatType": "custom",
  "repeatDetails": {
    "customDays": ["Saturday"],
    "intervalWeeks": 4
  },
  "reason": "Air filters should be changed every 1-3 months depending on usage and filter type. Monthly weekend scheduling ensures consistent maintenance without disrupting weekday routines."
}

{
  "title": "Test Smoke Detector Batteries",
  "repeatType": "custom",
  "repeatDetails": {
    "customDays": ["Sunday"],
    "intervalWeeks": 4
  },
  "reason": "Monthly testing ensures smoke detectors are functional for safety. Sunday testing creates a routine that's easy to remember and maintain."
}

Generate task details for: "${request.taskPrompt}"

\n\nAssistant:`;
  }

  private parseTaskDetails(response: string): TaskDetail {
    try {
      // Clean the response - remove any markdown formatting or extra text
      const cleanResponse = response.trim()
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .replace(/^[^{\[]*/, '') // Remove text before JSON
        .replace(/[^}\]]*$/, ''); // Remove text after JSON

      // Try to parse as JSON object
      const parsed = JSON.parse(cleanResponse);
      
      if (typeof parsed === 'object' && parsed !== null) {
        // Validate required fields
        if (!parsed.title || !parsed.repeatType || !parsed.reason) {
          throw new Error('Missing required fields in response');
        }

        // Validate repeat type
        const validRepeatTypes: RepeatType[] = ['daily', 'weekly', 'weekdays', 'custom'];
        if (!validRepeatTypes.includes(parsed.repeatType)) {
          throw new Error('Invalid repeat type');
        }

        return {
          title: parsed.title.trim(),
          repeatType: parsed.repeatType as RepeatType,
          repeatDetails: parsed.repeatDetails || undefined,
          reason: parsed.reason.trim()
        };
      } else {
        throw new Error('Response is not a valid object');
      }
    } catch (error) {
      // Fallback: provide default task details
      return this.generateDefaultTaskDetails(response);
    }
  }

  private generateDefaultTaskDetails(originalResponse: string): TaskDetail {
    // Extract title from original response or use a default
    const lines = originalResponse.split('\n').filter(line => line.trim().length > 0);
    const title = lines.find(line => line.toLowerCase().includes('title')) 
      || `Complete maintenance task`;

    return {
      title: title.replace(/^[^:]*:/, '').trim() || 'Complete maintenance task',
      repeatType: 'custom' as RepeatType,
      repeatDetails: {
        customDays: ['Saturday'],
        intervalWeeks: 4
      },
      reason: 'Regular monthly maintenance helps prevent issues and ensures optimal performance. Weekend scheduling provides adequate time for thorough completion.'
    };
  }
}