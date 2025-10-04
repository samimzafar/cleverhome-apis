import { Request, Response } from 'express';
import { CreateUserUseCase } from '../../../application/usecases/auth/create-user.usecase';
import { PrismaUserRepository } from '../../../infrastructure/repositories/prisma-user.repository';
import { ChangePasswordUseCase } from '../../../application/usecases/auth/change-password.usecase';
import { ChangePasswordSchema } from '../dtos/change-password.dto';
import { UpdateEmailUseCase } from '../../../application/usecases/update-email.usecase';
import { UpdateEmailSchema } from '../dtos/update-email.dto';


const repo = new PrismaUserRepository();
const useCase = new CreateUserUseCase(repo);
const changePasswordUseCase = new ChangePasswordUseCase(repo);
const updateEmailUseCase = new UpdateEmailUseCase(repo);


export const createUserHandler = async (req: Request, res: Response) => {
  try {
    const user = await useCase.execute(req.body);
    res.status(201).json(user);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

// Change Password
export const changePasswordHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    // Get user ID from authenticated request
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    // Validate the request body
    const validationResult = ChangePasswordSchema.safeParse(req.body);
    if (!validationResult.success) {
      // Transform technical validation errors into user-friendly messages
      const errors = validationResult.error.errors;
      const userFriendlyErrors = errors.map(err => {
        const field = err.path.join('.');
        
        // Convert technical validation messages to user-friendly ones
        let userMessage = err.message;
        
        // Common validation message translations
        if (err.message.includes('required')) {
          if (field === 'currentPassword') userMessage = 'Please enter your current password';
          else if (field === 'newPassword') userMessage = 'Please enter a new password';
          else if (field === 'confirmPassword') userMessage = 'Please confirm your new password';
        } else if (err.message.includes('min') || err.message.includes('length')) {
          userMessage = 'Password must be at least 8 characters long';
        } else if (err.message.includes('match')) {
          userMessage = 'Passwords do not match';
        }
        
        return userMessage;
      });

      // Single clear message for users
      const mainMessage = userFriendlyErrors.length === 1 
        ? userFriendlyErrors[0]
        : 'Please check your password information and try again';

      res.status(400).json({ 
        error: mainMessage,
        details: userFriendlyErrors
      });
      return;
    }

    // Execute the change password use case
    await changePasswordUseCase.execute(userId, validationResult.data);

    res.status(200).json({ 
      success: true,
      message: 'Password changed successfully' 
    });
  } catch (error: any) {
    console.error('Error changing password:', error);
    
    // Map specific error messages to appropriate HTTP status codes
    if (error.message === 'User not found') {
      res.status(404).json({ 
        error: 'User not found',
        message: 'The requested user account could not be found'
      });
    } else if (error.message === 'Current password is incorrect') {
      res.status(400).json({ 
        error: 'Invalid credentials',
        message: 'The current password you entered is incorrect'
      });
    } else if (error.message === 'User does not have a password set') {
      res.status(400).json({ 
        error: 'Password not set',
        message: 'This account does not have a password configured. Please use account recovery instead'
      });
    } else if (error.message === 'New password cannot be the same as your current password') {
      res.status(400).json({ 
        error: 'Password reuse not allowed',
        message: 'Your new password must be different from your current password'
      });
    } else {
      res.status(500).json({ 
        error: 'Server error',
        message: 'An unexpected error occurred. Please try again later'
      });
    }
  }
};


// Update Email
export const updateEmailHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    // Get user ID from authenticated request
    const userId = (req as any).user?.userId || (req as any).user?.id;

    if (!userId) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }


    // Validate the request body

    const validationResult = UpdateEmailSchema.safeParse(req.body);
    if (!validationResult.success) {
      const errors = validationResult.error.errors;
      const userFriendlyErrors = errors.map(err => {

        const field = err.path.join('.');
        
        let userMessage = err.message;
        
        if (err.message.includes('required')) {
          userMessage = 'Email is required';
        } else if (err.message.includes('email')) {
          userMessage = 'Please enter a valid email address';
        }
        
        return userMessage;

      });

      const mainMessage = userFriendlyErrors.length === 1 
        ? userFriendlyErrors[0]

        : 'Please check your email information and try again';


      res.status(400).json({ 
        error: mainMessage,
        details: userFriendlyErrors
      });
      return;
    }


    // Execute the update email use case

    await updateEmailUseCase.execute(userId, validationResult.data.email);

    res.status(200).json({ 
      success: true,
      message: 'Email updated successfully' 
    });
  } catch (error: any) {
    console.error('Error updating email:', error);
    

    // Map specific error messages to appropriate HTTP status codes

    if (error.message === 'User not found') {
      res.status(404).json({ 
        error: 'User not found',
        message: 'The requested user account could not be found'
      });
    } else if (error.message === 'Email is already in use by another account') {
      res.status(400).json({ 

        error: 'Email already exists',
        message: 'This email address is already associated with another account'
      });
    } else if (error.message === 'Invalid email format') {
      res.status(400).json({ 
        error: 'Invalid email',
        message: 'Please enter a valid email address'
      });

    } else {
      res.status(500).json({ 
        error: 'Server error',
        message: 'An unexpected error occurred. Please try again later'
      });
    }
  }
};