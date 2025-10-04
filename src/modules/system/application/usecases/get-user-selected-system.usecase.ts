// Updated GetUserSelectedSystemsByAddressUseCase with SKIP filtering

import { AddressEntity } from "../../../user/domain/entities/address.entity";
import { User } from "../../../user/domain/entities/user.entity";
import { AddressRepository } from "../../../user/domain/repositories/address.repository";
import { IUserRepository } from "../../../user/domain/repositories/user.repository";
import { UserSelectedSystemRepository } from "../../domain/repositories/userSelectedSystems.repository";
import { TaskRepository } from "../../../task/domain/repositories/task.repository";
import { TaskEntity } from "../../../task/domain/entities/task.entity";

// Enum for task status filter options
export enum TaskStatusFilter {
  PENDING = 'PENDING',
  OVERDUE = 'OVERDUE',
  ALL = 'ALL'
}

interface GetUserSelectedSystemsByAddressRequest {
  userId: string;
  addressId: string;
  includeAddress?: boolean;
  includeUser?: boolean;
  taskStatus?: TaskStatusFilter;
  excludeSkippedTasks?: boolean; // ✅ NEW: Option to exclude SKIP overrides
}

interface SystemData {
  systemId: string;
  name: string;
  hasSubsystems: boolean;
  subsystems: any[];
}

interface GetUserSelectedSystemsGroupedResponse {
  systems: Record<string, SystemData>;
  tasks: TaskEntity[];
  address?: AddressEntity;
  user?: User;
}

export class GetUserSelectedSystemsByAddressUseCase {
  constructor(
    private userSelectedSystemRepository: UserSelectedSystemRepository,
    private taskRepository: TaskRepository,
    private addressRepository: AddressRepository,
    private userRepository: IUserRepository
  ) {}

  async execute(request: GetUserSelectedSystemsByAddressRequest): Promise<GetUserSelectedSystemsGroupedResponse> {
    console.log("GetUserSelectedSystemsByAddressUseCase execute called with:", request);
    
    // Get all user selected systems for this address
    const selections = await this.userSelectedSystemRepository.findByUserAndAddress(
      request.userId,
      request.addressId
    );

    console.log(`Found ${selections.length} user selected systems`);

    // Create a map to group systems
    const systemsMap: Record<string, SystemData> = {};
    
    // Track subsystems we've already added to prevent duplicates
    const addedSubsystems = new Set<string>();
    
    // Collect userSelectedSystemIds for task retrieval
    const userSelectedSystemIds: string[] = [];
    
    // Process all selections
    selections.forEach(selection => {
      // Track userSelectedSystemId for tasks
      if (selection.id && !userSelectedSystemIds.includes(selection.id)) {
        userSelectedSystemIds.push(selection.id);
      }
      
      if (selection.system) {
        const systemName = selection.system.name;
        const systemId = selection.system.id;
        const hasSubsystem = !!selection.subSystemId;
        
        // Create a unique key for the system based on whether it has a subsystem or not
        const systemKey = hasSubsystem ? `${systemName}_withSubsystems` : `${systemName}_noSubsystems`;
        
        // Initialize the system data if it doesn't exist
        if (!systemsMap[systemKey]) {
          systemsMap[systemKey] = {
            systemId: systemId,
            name: systemName,
            hasSubsystems: hasSubsystem,
            subsystems: []
          };
        }
        
        // Add the subsystem to the array if it exists and isn't a duplicate
        if (selection.subSystem) {
          const subsystemKey = `${selection.subSystem.id}`;
          
          // Check if we've already added this subsystem
          if (!addedSubsystems.has(subsystemKey)) {
            addedSubsystems.add(subsystemKey);
            
            systemsMap[systemKey].subsystems.push({
              id: selection.subSystem.id,
              name: selection.subSystem.name,
              systemId: selection.subSystem.systemId,
              createdAt: selection.subSystem.createdAt,
              updatedAt: selection.subSystem.updatedAt
            });
          }
        }
      }
    });

    console.log("Systems map created:", Object.keys(systemsMap));
    
    // ✅ UPDATED: Fetch tasks with SKIP override filtering
    let tasks: TaskEntity[] = [];
    
    try {
      if (userSelectedSystemIds.length > 0) {
        // ✅ NEW: Choose task fetching method based on excludeSkippedTasks option
        const excludeSkipped = request.excludeSkippedTasks !== false; // Default to true
        
        if (excludeSkipped) {
          // Use new method that excludes SKIP overrides
          const taskPromises = userSelectedSystemIds.map(id => 
            this.taskRepository.findByUserSelectedSystemExcludingSkipped(id)
          );
          
          const taskResults = await Promise.all(taskPromises);
          const allTasks = taskResults.flat();
          
          console.log(`Found ${allTasks.length} tasks (SKIP overrides excluded)`);
          
          // Filter tasks based on the requested status
          tasks = this.filterTasksByStatus(allTasks, request.taskStatus || TaskStatusFilter.PENDING);
          
        } else {
          // Use original method that includes all tasks
          const taskPromises = userSelectedSystemIds.map(id => 
            this.taskRepository.findByUserSelectedSystem(id)
          );
          
          const taskResults = await Promise.all(taskPromises);
          const allTasks = taskResults.flat();
          
          console.log(`Found ${allTasks.length} tasks (all tasks included)`);
          
          // Filter tasks based on the requested status
          tasks = this.filterTasksByStatus(allTasks, request.taskStatus || TaskStatusFilter.PENDING);
        }
        
        console.log(`${tasks.length} tasks after status filtering: ${request.taskStatus || TaskStatusFilter.PENDING}`);
      } else {
        console.log("No user selected systems found, skipping task fetching");
      }
    } catch (error) {
      console.error("Error fetching tasks:", error);
      throw new Error(`Failed to fetch tasks: ${error instanceof Error ? error.message : String(error)}`);
    }

    // Fetch additional data if requested
    let address: AddressEntity | undefined = undefined;
    let user: User | undefined = undefined;

    // Only fetch address if requested
    if (request.includeAddress) {
      console.log("Fetching address with ID:", request.addressId);
      try {
        const addressResult = await this.addressRepository.findById(request.addressId);
        address = addressResult || undefined;
        console.log("Address fetch result:", address ? "Found" : "Not found");
        
        if (!address) {
          console.warn(`Address with ID ${request.addressId} not found`);
        }
      } catch (error) {
        console.error("Error fetching address:", error);
        // Don't throw here, as this is optional data
      }
    }
    
    // Only fetch user if requested
    if (request.includeUser) {
      console.log("Fetching user with ID:", request.userId);
      try {
        const userResult = await this.userRepository.findById(request.userId);
        user = userResult || undefined;
        console.log("User fetch result:", user ? "Found" : "Not found");
        
        if (!user) {
          console.warn(`User with ID ${request.userId} not found`);
        }
      } catch (error) {
        console.error("Error fetching user:", error);
        // Don't throw here, as this is optional data
      }
    }
    
    return {
      systems: systemsMap,
      tasks,
      address,
      user
    };
  }

  /**
   * Filter tasks based on the specified status
   */
  private filterTasksByStatus(tasks: TaskEntity[], statusFilter: TaskStatusFilter): TaskEntity[] {
    switch (statusFilter) {
      case TaskStatusFilter.PENDING:
        return tasks.filter(task => task.status === 'PENDING');
      
      case TaskStatusFilter.OVERDUE:
        return tasks.filter(task => task.status === 'OVERDUE');
      
      case TaskStatusFilter.ALL:
        return tasks; // Return all tasks without filtering
      
      default:
        // Default to PENDING if an invalid status is provided
        console.warn(`Invalid task status filter: ${statusFilter}, defaulting to PENDING`);
        return tasks.filter(task => task.status === 'PENDING');
    }
  }
}