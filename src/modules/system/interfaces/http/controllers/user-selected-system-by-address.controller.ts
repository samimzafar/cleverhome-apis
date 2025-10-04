// Updated UserSelectedSystemsController with SKIP override filtering

import { Request, Response } from 'express';
import { CreateUserSelectedSystemUseCase } from '../../../application/usecases/create-user-selected-systems.usecase';
import { GetUserSelectedSystemsByAddressUseCase, TaskStatusFilter } from '../../../application/usecases/get-user-selected-system.usecase';
import { SetDefaultAddressUseCase } from '../../../../user/application/usecases/address/set-default-address.usecase';
import { 
  createUserSelectedSystemSchema, 
  getUserSelectedSystemsQuerySchema 
} from '../dtos/user-selected-system.dto';
import { UserSelectedSystemMapper } from '../mappers/user-selected-system.mapper';
import { TaskMapper } from '../mappers/task.mapper';
import { AddressMapper } from '../mappers/address.mapper';
import { UserMapper } from '../mappers/user.mapper';

export class UserSelectedSystemsController {
  constructor(
    private createUserSelectedSystemUseCase: CreateUserSelectedSystemUseCase,
    private getUserSelectedSystemsByAddressUseCase: GetUserSelectedSystemsByAddressUseCase,
    private setDefaultAddressUseCase: SetDefaultAddressUseCase
  ) {}

async createUserSelectedSystem(req: Request, res: Response): Promise<void> {
    try {
      // Get user ID from auth middleware
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'User not authenticated' });
        return;
      }
      
      // Validate request body
      const validationResult = createUserSelectedSystemSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({ 
          success: false, 
          message: 'Validation failed', 
          errors: validationResult.error.errors 
        });
        return;
      }
      
      const data = validationResult.data;
      
      // Create UserSelectedSystem with validated data
      try {
        const userSelectedSystem = await this.createUserSelectedSystemUseCase.execute({
          userId,
          systemId: data.systemId,
          subSystemId: data.subSystemId,
          addressId: data.addressId
        });
        
        // Check if this is a pre-existing record (by checking if updatedAt is older than a few seconds)
        const isExisting = userSelectedSystem.id && 
          userSelectedSystem.createdAt && 
          (new Date().getTime() - userSelectedSystem.createdAt.getTime() > 5000);
        
        // Set this address as default when a system is selected for it
        try {
          await this.setDefaultAddressUseCase.execute(userId, data.addressId);
        } catch (error) {
          console.error('Error setting default address during system creation:', error);
          // Continue even if setting default fails - don't block the main operation
        }
        
        // Format response with fully populated data
        const response = UserSelectedSystemMapper.toDto(userSelectedSystem);
        
        // Return appropriate status code and message
        if (isExisting) {
          res.status(200).json({ 
            success: true, 
            message: 'Existing selection returned', 
            data: response 
          });
        } else {
          res.status(201).json({ 
            success: true, 
            message: 'New selection created', 
            data: response 
          });
        }
      } catch (error) {
        // Handle specific validation errors
        if (error instanceof Error) {
          if (
            error.message.includes('System not found') || 
            error.message.includes('Subsystem not found') ||
            error.message.includes('Subsystem does not belong') ||
            error.message.includes('Address not found') ||
            error.message.includes('Address does not belong')
          ) {
            res.status(400).json({ 
              success: false, 
              message: error.message 
            });
            return;
          }
        }
        
        // Re-throw other errors to be caught by the outer catch block
        throw error;
      }
    } catch (error) {
      console.error('Error creating user selected system:', error);
      res.status(500).json({ 
        success: false, 
        message: error instanceof Error ? error.message : 'An unknown error occurred' 
      });
    }
  }
  
  async getUserSelectedSystemsByAddress(req: Request, res: Response): Promise<void> {
    try {
      // Get user ID from auth middleware
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'User not authenticated' });
        return;
      }
      
      // ✅ UPDATED: Enhanced validation with SKIP override filtering
      const validationResult = getUserSelectedSystemsQuerySchema.safeParse(req.query);
      
      if (!validationResult.success) {
        res.status(400).json({ 
          success: false, 
          message: 'Validation failed', 
          errors: validationResult.error.errors 
        });
        return;
      }
      
      const { 
        addressId, 
        includeAddress, 
        includeUser, 
        taskStatus,
        excludeSkippedTasks // ✅ NEW parameter
      } = validationResult.data;
      
      // Ensure addressId is provided
      if (!addressId) {
        res.status(400).json({
          success: false,
          message: 'Address ID is required'
        });
        return;
      }
      
      // Set this address as default when user is viewing it
      try {
        await this.setDefaultAddressUseCase.execute(userId, addressId);
      } catch (error) {
        console.error('Error setting default address:', error);
        // Continue even if setting default fails - don't block the main operation
      }
      
      let result;
      try {
        // ✅ UPDATED: Get user selected systems with SKIP override filtering
        result = await this.getUserSelectedSystemsByAddressUseCase.execute({
          userId,
          addressId,
          includeAddress: includeAddress === 'true',
          includeUser: includeUser === 'true',
          taskStatus: taskStatus as TaskStatusFilter,
          excludeSkippedTasks: excludeSkippedTasks !== 'false' // Default to true unless explicitly set to false
        });
        
        // Transform the systems map to the requested format with separate instances
        const transformedSystems = this.transformSystemsToArray(result.systems);
        
        // ✅ UPDATED: Enhanced response with override filtering info
        const responseData: any = {
          systems: transformedSystems,
          tasks: result.tasks.map(task => TaskMapper.toDto(task)),
          // Include metadata about the filtering applied
          taskFilter: {
            status: taskStatus || 'PENDING',
            totalTasks: result.tasks.length,
            excludeSkippedTasks: excludeSkippedTasks !== 'false', // ✅ NEW
            note: excludeSkippedTasks !== 'false' 
              ? 'Tasks with SKIP overrides are excluded from results'
              : 'All tasks included (including those with SKIP overrides)'
          }
        };
        
        // Add address if requested and available
        if (includeAddress === 'true' && result.address) {
          responseData.addresses = [AddressMapper.toDto(result.address)];
        }
        
        // Add user if requested and available
        if (includeUser === 'true' && result.user) {
          responseData.user = UserMapper.toDto(result.user);
        }
        
        res.status(200).json({ 
          success: true, 
          data: responseData
        });
      } catch (error) {
        // Handle specific errors with appropriate status codes
        if (error instanceof Error && error.message.includes('Failed to fetch tasks') && result) {
          // Task fetching errors are treated as a partial failure
          const transformedSystems = this.transformSystemsToArray(result.systems);
          
          res.status(207).json({
            success: false,
            message: 'Partial data retrieved',
            error: error.message,
            data: { 
              systems: transformedSystems,
              taskFilter: {
                status: taskStatus || 'PENDING',
                totalTasks: 0,
                excludeSkippedTasks: excludeSkippedTasks !== 'false'
              }
            }
          });
          return;
        }
        
        // Re-throw to the outer catch
        throw error;
      }
    } catch (error) {
      console.error('Error getting user selected systems:', error);
      res.status(500).json({ 
        success: false, 
        message: error instanceof Error ? error.message : 'An unknown error occurred' 
      });
    }
  }

  /**
   * Transforms the systems map to an array with separate instances for systems with/without subsystems
   */
  private transformSystemsToArray(systemsMap: Record<string, any>): any[] {
    const result = [];
    
    // Iterate through each system in the map
    for (const [systemKey, systemData] of Object.entries(systemsMap)) {
      // Create the system object with the requested structure
      const system = {
        id: systemData.systemId,
        name: systemData.name,
        // For systems without subsystems, return an empty array
        // For systems with subsystems, return the array of subsystems
        subSystems: systemData.hasSubsystems ? systemData.subsystems.map((subsystem: { id: any; name: any; }) => ({
          id: subsystem.id,
          name: subsystem.name
        })) : []
      };
      
      result.push(system);
    }
    
    return result;
  }
}
