import { Request, Response } from "express";
import { CreateTaskUseCase } from "../../../application/usecases/create-task.usecase";
import { UpdateTaskUseCase } from "../../../application/usecases/update-task.usecase";
import { DeleteTaskUseCase } from "../../../application/usecases/delete-task.usecase";
import { GetTasksUseCase } from "../../../application/usecases/get-tasks.usecase";
import { CompleteTaskUseCase } from "../../../application/usecases/complete-task.usecase";
import { 
  createTaskSchema, 
  updateTaskSchema, 
  deleteTaskSchema, 
  getTasksQuerySchema 
} from "../dtos/task.dto";
import { TaskEntity } from "../../../domain/entities/task.entity";
import moment from "moment-timezone";
import { TaskStatus } from "@prisma/client";

export class TaskController {
  constructor(
    private createTaskUseCase: CreateTaskUseCase,
    private getTasksUseCase: GetTasksUseCase,
    private updateTaskUseCase: UpdateTaskUseCase,
    private deleteTaskUseCase: DeleteTaskUseCase,
    private completeTaskUseCase: CompleteTaskUseCase
  ) {}

  async createTask(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "User not authenticated" });
        return;
      }

      const validationResult = createTaskSchema.safeParse(req.body);
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validationResult.error.errors,
        });
        return;
      }

      const taskData = validationResult.data;
      const result = await this.createTaskUseCase.execute({
        userId,
        userSelectedSystemId: taskData.userSelectedSystemId,
        title: taskData.title,
        date: taskData.date,
        repeat: taskData.repeat,
        customRepeatDays: taskData.customRepeatDays,
        customRepeatInterval: taskData.customRepeatInterval,
        endDate: taskData.endDate
      });

      const responseData = {
        ...this.mapToResponseDto(result.task),
        isRecurring: !!result.series,
        series: result.series ? {
          id: result.series.id,
          title: result.series.title,
          repeat: result.series.repeat,
          startDate: moment.utc(result.series.startDate).format("YYYY-MM-DD"),
          endDate: result.series.endDate ? moment.utc(result.series.endDate).format("YYYY-MM-DD") : null,
          isActive: result.series.isActive,
          customRepeatDays: result.series.customRepeatDays,
          customRepeatInterval: result.series.customRepeatInterval,
        } : null,
      };

      res.status(201).json({
        success: true,
        data: responseData,
        message: result.series ? "Recurring task created successfully" : "Task created successfully",
      });
    } catch (error) {
      this.handleError(res, error, "Error creating task:");
    }
  }

  async updateTask(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "User not authenticated" });
        return;
      }

      const { taskId } = req.params;
      const validationResult = updateTaskSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validationResult.error.errors,
        });
        return;
      }

      const updateData = validationResult.data;
      const result = await this.updateTaskUseCase.execute({
        taskId,
        userId,
        ...updateData,
      });

      const responseData = {
        task: this.mapToResponseDto(result.task),
        series: result.series ? {
          id: result.series.id,
          title: result.series.title,
          repeat: result.series.repeat,
          startDate: moment.utc(result.series.startDate).format("YYYY-MM-DD"),
          endDate: result.series.endDate ? moment.utc(result.series.endDate).format("YYYY-MM-DD") : null,
          isActive: result.series.isActive,
          customRepeatDays: result.series.customRepeatDays,
          customRepeatInterval: result.series.customRepeatInterval,
        } : null,
        override: result.override ? {
          id: result.override.id,
          originalDate: moment.utc(result.override.originalDate).format("YYYY-MM-DD"),
          overrideDate: result.override.overrideDate 
            ? moment.utc(result.override.overrideDate).format("YYYY-MM-DD") 
            : null,
          overrideType: result.override.overrideType,
          overrideTitle: result.override.overrideTitle
        } : null,
        conversion: result.conversionPerformed || null,
        overrideApplied: result.overrideApplied || false,
      };

      // Generate message
      let message = "Task updated successfully";
      if (result.overrideApplied) {
        message = "Task rescheduled with pattern override";
      } else if (result.conversionPerformed) {
        message = result.conversionPerformed.operation;
      } else if (updateData.updateScope === 'this_and_future') {
        message = "Task and future occurrences updated successfully";
      }

      res.status(200).json({
        success: true,
        data: responseData,
        message: message,
      });
    } catch (error) {
      this.handleError(res, error, "Error updating task:");
    }
  }

  // ✅ UPDATED: Delete with skip override support
  async deleteTask(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "User not authenticated" });
        return;
      }

      const { taskId } = req.params;
      const { deleteType = "single" } = req.query;

      const validationResult = deleteTaskSchema.safeParse({ deleteType });
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          message: "Invalid deleteType. Use 'single' or 'this_and_future'",
        });
        return;
      }

      const result = await this.deleteTaskUseCase.execute({
        taskId,
        userId,
        deleteType: validationResult.data.deleteType,
      });

      // ✅ NEW: Include skip override info in response
      const responseData: any = {
        message: result.message,
      };

      if (result.override) {
        responseData.override = {
          id: result.override.id,
          originalDate: moment.utc(result.override.originalDate).format("YYYY-MM-DD"),
          overrideType: result.override.overrideType,
          skipApplied: result.skipApplied || false
        };
      }

      res.status(200).json({
        success: true,
        data: responseData,
      });
    } catch (error) {
      this.handleError(res, error, "Error deleting task:");
    }
  }

  async getTasks(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "User not authenticated" });
        return;
      }

      const validationResult = getTasksQuerySchema.safeParse(req.query);
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validationResult.error.errors,
        });
        return;
      }

      const queryParams = validationResult.data;
      const tasks = await this.getTasksUseCase.execute({
        userId,
        status: queryParams.status,
        userSelectedSystemId: queryParams.userSelectedSystemId,
      });

      const response = tasks.map((task) => this.mapToResponseDto(task));

      res.status(200).json({
        success: true,
        data: response,
        meta: {
          total: response.length,
          pending: response.filter(task => task.status === TaskStatus.PENDING).length,
          completed: response.filter(task => task.status === TaskStatus.COMPLETED).length,
          overdue: response.filter(task => task.status === TaskStatus.OVERDUE).length,
          recurring: response.filter(task => task.isRecurring).length,
          overrides: response.filter(task => task.isOverride).length,
        },
      });
    } catch (error) {
      this.handleError(res, error, "Error getting tasks:");
    }
  }

  async completeTask(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "User not authenticated" });
        return;
      }

      const { taskId } = req.params;
      const result = await this.completeTaskUseCase.execute({
        taskId,
        userId,
      });

      res.status(200).json({
        success: true,
        data: {
          id: result.task.id,
          title: result.task.title,
          status: result.task.status,
          date: moment.utc(result.task.date).format("YYYY-MM-DD"),
          isRecurring: !!result.task.recurringTaskSeriesId,
          isOverride: result.task.isOverride,
          completedAt: new Date().toISOString(),
        },
        message: result.message,
      });
    } catch (error) {
      this.handleError(res, error, "Error completing task:");
    }
  }

  private mapToResponseDto(task: TaskEntity) {
    return {
      id: task.id,
      userId: task.userId,
      userSelectedSystemId: task.userSelectedSystemId,
      recurringTaskSeriesId: task.recurringTaskSeriesId,
      originalScheduledDate: task.originalScheduledDate 
        ? moment.utc(task.originalScheduledDate).format("YYYY-MM-DD") 
        : null,
      title: task.title,
      date: moment.utc(task.date).format("YYYY-MM-DD"),
      status: task.status,
      isRecurring: !!task.recurringTaskSeriesId,
      isOverride: task.isOverride,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    };
  }

  private handleError(res: Response, error: unknown, logPrefix: string): void {
    if (
      error instanceof Error &&
      (error.message.includes("Task not found") ||
        error.message.includes("does not belong") ||
        error.message.includes("Cannot reschedule") ||
        error.message.includes("violates the recurring pattern") ||
        error.message.includes("Set \"allowOverride\": true") ||
        error.message.includes("Custom repeat days") ||
        error.message.includes("End date must be after") ||
        error.message.includes("Invalid date format"))
    ) {
      res.status(400).json({ 
        success: false, 
        message: error.message,
        hint: error.message.includes("violates the recurring pattern") 
          ? "Set 'allowOverride: true' in your request to reschedule against the pattern"
          : undefined
      });
      return;
    }

    console.error(logPrefix, error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "An unknown error occurred",
    });
  }
}
