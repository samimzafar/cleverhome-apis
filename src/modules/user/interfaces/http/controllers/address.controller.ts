// src/interfaces/controllers/address.controller.ts
import { Request, Response } from 'express';
import { CreateAddressUseCase } from '../../../application/usecases/address/create-address.usecase';
import { GetAddressUseCase } from '../../../application/usecases/address/get-address.usecase';
import { GetAddressByIdUseCase } from '../../../application/usecases/address/get-address-by-id.usecase';
import { UpdateAddressUseCase } from '../../../application/usecases/address/update-address.usecase';
import { DeleteAddressUseCase } from '../../../application/usecases/address/delete-address.usecase';
import { SetDefaultAddressUseCase } from '../../../application/usecases/address/set-default-address.usecase';
import { createAddressSchema, updateAddressSchema, AddressDto } from '../dtos/address.dto';

export class AddressController {
  constructor(
    private createAddressUseCase: CreateAddressUseCase,
    private getAddressUseCase: GetAddressUseCase,
    private getAddressByIdUseCase: GetAddressByIdUseCase,
    private updateAddressUseCase: UpdateAddressUseCase,
    private deleteAddressUseCase: DeleteAddressUseCase,
    private setDefaultAddressUseCase: SetDefaultAddressUseCase
  ) {}

  async createAddress(req: Request, res: Response): Promise<void> {
    try {
      // Get user from request
      const user = (req as any).user;
      if (!user || !user.id) {
        res.status(401).json({ error: 'User identification missing from request' });
        return;
      }
      
      const userId = user.id;
      
      // Validate request body using Zod
      const validationResult = createAddressSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({ 
          error: 'Validation error', 
          details: validationResult.error.format() 
        });
        return;
      }
      
      const address = await this.createAddressUseCase.execute(userId, validationResult.data);
      
      // Transform to DTO for response
      const addressDto = AddressDto.fromEntity(address);
      
      res.status(201).json(addressDto);
    } catch (error: any) {
      console.error('Error creating address:', error);
      res.status(500).json({ error: `Failed to create address ${error}` });
    }
  }

  async getAllAddresses(req: Request, res: Response): Promise<void> {
    try {
      // Get user from request
      const user = (req as any).user;
      if (!user || !user.id) {
        res.status(401).json({ error: 'User identification missing from request' });
        return;
      }
      
      const userId = user.id;
      const addresses = await this.getAddressUseCase.execute(userId);
      
      // Transform to DTOs for response
      const addressDtos = addresses.map(address => AddressDto.fromEntity(address));
      
      res.status(200).json(addressDtos);
    } catch (error) {
      console.error('Error retrieving addresses:', error);
      res.status(500).json({ error: `Failed to retrieve addresses ${error}` });
    }
  }

  async getAddressById(req: Request, res: Response): Promise<void> {
    try {
      // Get user from request
      const user = (req as any).user;
      if (!user || !user.id) {
        res.status(401).json({ error: 'User identification missing from request' });
        return;
      }
      
      const userId = user.id;
      const addressId = req.params.id;
      
      if (!addressId) {
        res.status(400).json({ error: 'Address ID is required' });
        return;
      }
      
      const address = await this.getAddressByIdUseCase.execute(userId, addressId);
      
      if (!address) {
        res.status(404).json({ error: 'Address not found or does not belong to user' });
        return;
      }
      
      // Transform to DTO for response
      const addressDto = AddressDto.fromEntity(address);
      
      res.status(200).json(addressDto);
    } catch (error) {
      console.error('Error retrieving address:', error);
      res.status(500).json({ error: `Failed to retrieve address ${error}` });
    }
  }

  async updateAddress(req: Request, res: Response): Promise<void> {
    try {
      // Get user from request
      const user = (req as any).user;
      if (!user || !user.id) {
        res.status(401).json({ error: 'User identification missing from request' });
        return;
      }
      
      const userId = user.id;
      const addressId = req.params.id;
      
      if (!addressId) {
        res.status(400).json({ error: 'Address ID is required' });
        return;
      }
      
      // Validate request body using Zod
      const validationResult = updateAddressSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({ 
          error: 'Validation error', 
          details: validationResult.error.format() 
        });
        return;
      }
      
      const address = await this.updateAddressUseCase.execute(userId, addressId, validationResult.data);
      
      // Transform to DTO for response
      const addressDto = AddressDto.fromEntity(address);
      
      res.status(200).json(addressDto);
    } catch (error: any) {
      console.error('Error updating address:', error);
      if (error.message === 'Address not found') {
        res.status(404).json({ error: error.message });
      } else if (error.message === 'Address does not belong to this user') {
        res.status(403).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Failed to update address' });
      }
    }
  }

  async deleteAddress(req: Request, res: Response): Promise<void> {
    try {
      // Get user from request
      const user = (req as any).user;
      if (!user || !user.id) {
        res.status(401).json({ error: 'User identification missing from request' });
        return;
      }
      
      const userId = user.id;
      const addressId = req.params.id;
      
      if (!addressId) {
        res.status(400).json({ error: 'Address ID is required' });
        return;
      }
      
      await this.deleteAddressUseCase.execute(userId, addressId);
      res.status(204).send();
    } catch (error: any) {
      console.error('Error deleting address:', error);
      if (error.message === 'Address not found') {
        res.status(404).json({ error: error.message });
      } else if (error.message === 'Address does not belong to this user') {
        res.status(403).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Failed to delete address' });
      }
    }
  }

  async setDefaultAddress(req: Request, res: Response): Promise<void> {
    try {
      // Get user from request
      const user = (req as any).user;
      if (!user || !user.id) {
        res.status(401).json({ error: 'User identification missing from request' });
        return;
      }
      
      const userId = user.id;
      const addressId = req.params.id;
      
      if (!addressId) {
        res.status(400).json({ error: 'Address ID is required' });
        return;
      }
      
      // Set the address as default
      const address = await this.setDefaultAddressUseCase.execute(userId, addressId);
      
      // Transform to DTO for response
      const addressDto = AddressDto.fromEntity(address);
      
      res.status(200).json(addressDto);
    } catch (error: any) {
      console.error('Error setting default address:', error);
      if (error.message === 'Address not found or does not belong to user') {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Failed to set default address' });
      }
    }
  }
}