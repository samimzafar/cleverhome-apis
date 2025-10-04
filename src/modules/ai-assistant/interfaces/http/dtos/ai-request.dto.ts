// src/interfaces/http/dtos/ai-request.dto.ts
// export interface GenerateAIResponseDto {
//   userInput: string;
//   contextOverride?: string;
// }

export interface GenerateAIRequestDto {
  userInput: string;
  contextOverride?: string;
}

export interface GenerateShoppingItemsRequestDto {
  taskName: string;
  systemType?: string;
  subsystemType?: string;
}

export interface AIResponseDto {
  response: string;
  timestamp: string;
  modelUsed: string;
  success: boolean;
}

export interface SystemCatalogDto {
  systems: Record<string, {
    systemName: string;
    subsystems: string[];
  }>;
  totalSystems: number;
}

export interface HealthCheckDto {
  aiService: boolean;
  timestamp: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
}

export interface ShoppingItemsResponseDto {
  items: string[];
  taskName: string;
  timestamp: string;
  modelUsed: string;
  success: boolean;
}

// New DTOs for Task Suggestion APIs
export interface GenerateTaskPromptsRequestDto {
  systemName: string;
  subsystemName?: string;
}

export interface TaskPromptsResponseDto {
  taskPrompts: string[];
  systemName: string;
  subsystemName?: string;
  timestamp: string;
  modelUsed: string;
  success: boolean;
}

export interface GenerateTaskDetailsRequestDto {
  taskPrompt: string;
  systemName?: string;
  subsystemName?: string;
}

export type RepeatTypeDto = 'daily' | 'weekly' | 'weekdays' | 'monthly' | 'yearly' | 'custom';



export interface TaskDetailDto {
  title: string;
  repeatType: RepeatTypeDto;
  repeatDetails?: {
    dayOfWeek?: string; // For weekly tasks (Monday, Tuesday, etc.)
    customDays?: string[]; // For custom tasks (array of day names)
    intervalWeeks?: number; // For custom tasks (every 1, 2, 3... weeks)
  };
  reason: string;
}

export interface TaskDetailsResponseDto {
  taskDetail: TaskDetailDto;
  originalPrompt: string;
  timestamp: string;
  modelUsed: string;
  success: boolean;
}