// modules/ai-assistant/infrastructure/repositories/bedrock-ai.repository.ts
import {
  BedrockRuntimeClient,
  InvokeModelCommand
} from "@aws-sdk/client-bedrock-runtime";
import { TextDecoder } from "util";
import { AIServiceRepository } from '../../domain/repositories/ai-service.repository';
import { AIResponseEntity } from '../../domain/entities/ai-response.entity';
import { ModelConfiguration } from '../../domain/entities/model-configuration.entity';
import { APP_CONSTANTS } from '../../../../constants/AppConstant/app.constants';

export class BedrockAIRepositoryImpl implements AIServiceRepository {
  private readonly client: BedrockRuntimeClient;
  private readonly decoder: TextDecoder;

  constructor() {
    this.client = new BedrockRuntimeClient({ 
      region: APP_CONSTANTS.AWS_REGION,
      credentials: APP_CONSTANTS.BEDROCK_ACCESS_KEY_ID && APP_CONSTANTS.BEDROCK_SECRET_ACCESS_KEY ? {
        accessKeyId: APP_CONSTANTS.BEDROCK_ACCESS_KEY_ID,
        secretAccessKey: APP_CONSTANTS.BEDROCK_SECRET_ACCESS_KEY
      } : undefined
    });
    this.decoder = new TextDecoder();
  }

  async generateResponse(prompt: string, modelConfig: ModelConfiguration): Promise<AIResponseEntity> {
    // Different models use different request formats
    const requestBody = this.buildRequestBody(prompt, modelConfig);
    
    const command = new InvokeModelCommand({
      modelId: modelConfig.modelId,
      contentType: "application/json",
      accept: "application/json",
      body: JSON.stringify(requestBody)
    });

    try {
      const response = await this.client.send(command);
      const json = JSON.parse(this.decoder.decode(response.body));
      
      // Handle different response formats
      const content = this.extractContent(json, modelConfig.modelId);
      
      return new AIResponseEntity(
        content,
        new Date(),
        modelConfig.modelId,
        content?.length
      );
    } catch (error) {
      console.error("Bedrock AI service error:", error);
      
      // Enhanced error handling
      if (error instanceof Error) {
        if (error.message.includes("don't have access")) {
          throw new Error(`Model access denied. Please check: 1) Model ID: ${modelConfig.modelId} 2) AWS region: ${APP_CONSTANTS.AWS_REGION} 3) Account permissions for Bedrock`);
        }
        if (error.message.includes("ValidationException")) {
          throw new Error(`Invalid model parameters for ${modelConfig.modelId}. Check model documentation.`);
        }
      }
      
      throw new Error(`Failed to invoke Claude model via Bedrock: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private buildRequestBody(prompt: string, modelConfig: ModelConfiguration): any {
    const modelId = modelConfig.modelId.toLowerCase();
    
    // Claude 3 models use Messages API
    if (modelId.includes('claude-3')) {
      return {
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: modelConfig.maxTokens,
        temperature: modelConfig.temperature,
        top_k: modelConfig.topK,
        top_p: modelConfig.topP,
        stop_sequences: modelConfig.stopSequences,
        messages: [
          {
            role: "user",
            content: prompt.replace('\n\nHuman: ', '').replace('\n\nAssistant:', '')
          }
        ]
      };
    }
    
    // Legacy Claude models use completion format
    return {
      prompt,
      max_tokens_to_sample: modelConfig.maxTokens,
      temperature: modelConfig.temperature,
      top_k: modelConfig.topK,
      top_p: modelConfig.topP,
      stop_sequences: modelConfig.stopSequences
    };
  }

  private extractContent(json: any, modelId: string): string {
    const modelIdLower = modelId.toLowerCase();
    
    // Claude 3 models return content in messages format
    if (modelIdLower.includes('claude-3')) {
      return json.content?.[0]?.text || json.completion || '';
    }
    
    // Legacy models return completion directly
    return json.completion || '';
  }

  async isHealthy(): Promise<boolean> {
    try {
      const testConfig = new ModelConfiguration(
        APP_CONSTANTS.BEDROCK_MODEL_ID || 'anthropic.claude-instant-v1',
        10,
        0.1
      );
      
      // Simple test prompt
      const testPrompt = "\n\nHuman: Hello\n\nAssistant:";
      
      await this.generateResponse(testPrompt, testConfig);
      return true;
    } catch (error) {
      console.error("AI Health check failed:", error);
      return false;
    }
  }
  
}


// Alternative: Add a model availability checker
export class BedrockModelChecker {
  private readonly client: BedrockRuntimeClient;

  constructor() {
    this.client = new BedrockRuntimeClient({ 
      region: APP_CONSTANTS.AWS_REGION,
      credentials: APP_CONSTANTS.BEDROCK_ACCESS_KEY_ID && APP_CONSTANTS.BEDROCK_SECRET_ACCESS_KEY ? {
        accessKeyId: APP_CONSTANTS.BEDROCK_ACCESS_KEY_ID,
        secretAccessKey: APP_CONSTANTS.BEDROCK_SECRET_ACCESS_KEY
      } : undefined
    });
  }

  async checkAvailableModels(): Promise<string[]> {
    const modelsToCheck = [
      'anthropic.claude-instant-v1',
      'anthropic.claude-v2',
      'anthropic.claude-3-haiku-20240307-v1:0',
      'anthropic.claude-3-sonnet-20240229-v1:0',
      'anthropic.claude-3-5-sonnet-20241022-v2:0'
    ];

    const availableModels: string[] = [];

    for (const modelId of modelsToCheck) {
      try {
        const command = new InvokeModelCommand({
          modelId,
          contentType: "application/json",
          accept: "application/json",
          body: JSON.stringify({
            prompt: "\n\nHuman: Hi\n\nAssistant:",
            max_tokens_to_sample: 10
          })
        });

        await this.client.send(command);
        availableModels.push(modelId);
        console.log(`✅ Model available: ${modelId}`);
      } catch (error) {
        console.log(`❌ Model not available: ${modelId}`);
      }
    }

    return availableModels;
  }
}