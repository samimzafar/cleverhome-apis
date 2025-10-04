// src/interfaces/routes/address.routes.ts
import { Router } from 'express';
import { authMiddleware } from '../../../../../middleware/auth.middleware';
import { AddressController } from '../controllers/address.controller';
import { PrismaAddressRepository } from '../../../infrastructure/repositories/address.repository';
import { CreateAddressUseCase } from '../../../application/usecases/address/create-address.usecase';
import { GetAddressUseCase } from '../../../application/usecases/address/get-address.usecase';
import { GetAddressByIdUseCase } from '../../../application/usecases/address/get-address-by-id.usecase';
import { UpdateAddressUseCase } from '../../../application/usecases/address/update-address.usecase';
import { DeleteAddressUseCase } from '../../../application/usecases/address/delete-address.usecase';
import { SetDefaultAddressUseCase } from '../../../application/usecases/address/set-default-address.usecase';

const addressRouter = Router();

// Setup repository and use cases
const addressRepository = new PrismaAddressRepository();
const createAddressUseCase = new CreateAddressUseCase(addressRepository);
const getAddressUseCase = new GetAddressUseCase(addressRepository);
const getAddressByIdUseCase = new GetAddressByIdUseCase(addressRepository);
const updateAddressUseCase = new UpdateAddressUseCase(addressRepository);
const deleteAddressUseCase = new DeleteAddressUseCase(addressRepository);
const setDefaultAddressUseCase = new SetDefaultAddressUseCase(addressRepository);

// Setup controller
const addressController = new AddressController(
  createAddressUseCase,
  getAddressUseCase,
  getAddressByIdUseCase,
  updateAddressUseCase,
  deleteAddressUseCase,
  setDefaultAddressUseCase
);

/**
 * @swagger
 * /addresses/add-address:
 *   post:
 *     summary: Create a new address for the authenticated user
 *     description: Creates a new address entry associated with the authenticated user's account. The address can be used for deliveries, billing, and other location-based services.
 *     tags: [Address]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [street, city, postalCode, province]
 *             properties:
 *               label:
 *                 type: string
 *                 description: Custom label for the address (e.g., Home, Office, etc.)
 *                 example: "Home 01"
 *               address_lookup:
 *                 type: string
 *                 description: Address lookup reference or formatted address string
 *                 example: "address_lookup 01"
 *               street:
 *                 type: string
 *                 description: Street address including house number
 *                 example: "123 Maple Street"
 *               unit:
 *                 type: string
 *                 description: Unit, apartment, or suite number
 *                 example: "Suite 200"
 *               city:
 *                 type: string
 *                 description: City name
 *                 example: "Springfield"
 *               postalCode:
 *                 type: string
 *                 description: Postal or ZIP code
 *                 example: "12345"
 *               province:
 *                 type: string
 *                 description: Province or state
 *                 example: "Illinois"
 *               latitude:
 *                 type: string
 *                 description: Latitude coordinate for the address
 *                 example: "39.7817"
 *               longitude:
 *                 type: string
 *                 description: Longitude coordinate for the address
 *                 example: "-89.6501"
 *           example:
 *             label: "Home 01"
 *             address_lookup: "address_lookup 01"
 *             street: "123 Maple Street"
 *             unit: "Suite 200"
 *             city: "Springfield"
 *             postalCode: "12345"
 *             province: "Illinois"
 *             latitude: "39.7817"
 *             longitude: "-89.6501"
 *     responses:
 *       201:
 *         description: Address created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   format: uuid
 *                   example: "883b81d1-9456-427f-aacc-762da63c6f1c"
 *                 userId:
 *                   type: string
 *                   format: uuid
 *                   example: "7111a2ba-3d6f-4d55-89f1-9829e54c264f"
 *                 label:
 *                   type: string
 *                   example: "Home 01"
 *                 address_lookup:
 *                   type: string
 *                   example: "address_lookup 01"
 *                 street:
 *                   type: string
 *                   example: "123 Maple Street"
 *                 unit:
 *                   type: string
 *                   example: "Suite 200"
 *                 city:
 *                   type: string
 *                   example: "Springfield"
 *                 postalCode:
 *                   type: string
 *                   example: "12345"
 *                 province:
 *                   type: string
 *                   example: "Illinois"
 *                 latitude:
 *                   type: string
 *                   example: "39.7817"
 *                 longitude:
 *                   type: string
 *                   example: "-89.6501"
 *       400:
 *         description: Invalid input data or validation error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Street address is required"
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Authentication required"
 */
addressRouter.post('/add-address', authMiddleware, (req, res) => addressController.createAddress(req, res));

/**
 * @swagger
 * /addresses/get-address:
 *   get:
 *     summary: Retrieve all addresses for the authenticated user
 *     description: Returns a list of all addresses associated with the authenticated user's account, including coordinates and lookup information.
 *     tags: [Address]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: includeUsage
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include usage statistics for each address
 *         example: true
 *     responses:
 *       200:
 *         description: Addresses retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     format: uuid
 *                     example: "883b81d1-9456-427f-aacc-762da63c6f1c"
 *                   userId:
 *                     type: string
 *                     format: uuid
 *                     example: "7111a2ba-3d6f-4d55-89f1-9829e54c264f"
 *                   label:
 *                     type: string
 *                     example: "Home 01"
 *                   address_lookup:
 *                     type: string
 *                     example: "address_lookup 01"
 *                   street:
 *                     type: string
 *                     example: "123 Maple Street"
 *                   unit:
 *                     type: string
 *                     example: "Suite 200"
 *                   city:
 *                     type: string
 *                     example: "Springfield"
 *                   postalCode:
 *                     type: string
 *                     example: "12345"
 *                   province:
 *                     type: string
 *                     example: "Illinois"
 *                   latitude:
 *                     type: string
 *                     example: "39.7817"
 *                   longitude:
 *                     type: string
 *                     example: "-89.6501"
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Authentication required"
 */

addressRouter.get('/get-address', authMiddleware, (req, res) => addressController.getAllAddresses(req, res));

// /**
//  * @swagger
//  * /addresses/{id}:
//  *   get:
//  *     summary: Retrieve a specific address by its unique ID
//  *     description: Returns detailed information about a specific address belonging to the authenticated user, including coordinates and lookup information.
//  *     tags: [Address]
//  *     security:
//  *       - bearerAuth: []
//  *     parameters:
//  *       - in: path
//  *         name: id
//  *         required: true
//  *         schema:
//  *           type: string
//  *           format: uuid
//  *         description: Unique identifier of the address to retrieve
//  *         example: "883b81d1-9456-427f-aacc-762da63c6f1c"
//  *     responses:
//  *       200:
//  *         description: Address retrieved successfully
//  *         content:
//  *           application/json:
//  *             schema:
//  *               type: object
//  *               properties:
//  *                 id:
//  *                   type: string
//  *                   format: uuid
//  *                   example: "883b81d1-9456-427f-aacc-762da63c6f1c"
//  *                 userId:
//  *                   type: string
//  *                   format: uuid
//  *                   example: "7111a2ba-3d6f-4d55-89f1-9829e54c264f"
//  *                 label:
//  *                   type: string
//  *                   example: "Home 01"
//  *                 address_lookup:
//  *                   type: string
//  *                   example: "address_lookup 01"
//  *                 street:
//  *                   type: string
//  *                   example: "123 Maple Street"
//  *                 unit:
//  *                   type: string
//  *                   example: "Suite 200"
//  *                 city:
//  *                   type: string
//  *                   example: "Springfield"
//  *                 postalCode:
//  *                   type: string
//  *                   example: "12345"
//  *                 province:
//  *                   type: string
//  *                   example: "Illinois"
//  *                 latitude:
//  *                   type: string
//  *                   example: "39.7817"
//  *                 longitude:
//  *                   type: string
//  *                   example: "-89.6501"
//  *       401:
//  *         description: Authentication required - invalid or missing bearer token
//  *       404:
//  *         description: Address not found or does not belong to the authenticated user
//  *         content:
//  *           application/json:
//  *             schema:
//  *               type: object
//  *               properties:
//  *                 success:
//  *                   type: boolean
//  *                   example: false
//  *                 error:
//  *                   type: string
//  *                   example: "Address not found"
//  */
// addressRouter.get('/:id', authMiddleware, (req, res) => addressController.getAddressById(req, res));

/**
 * @swagger
 * /addresses/update/{id}:
 *   put:
 *     summary: Update an existing address with new information
 *     description: Updates all fields of an existing address. All required address fields must be provided in the request body.
 *     tags: [Address]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Unique identifier of the address to update
 *         example: "883b81d1-9456-427f-aacc-762da63c6f1c"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [street, city, postalCode, province]
 *             properties:
 *               label:
 *                 type: string
 *                 description: Updated custom label for the address
 *                 example: "Home 02"
 *               address_lookup:
 *                 type: string
 *                 description: Updated address lookup reference
 *                 example: "address_lookup 02"
 *               street:
 *                 type: string
 *                 description: Updated street address including house number
 *                 example: "456 Oak Avenue"
 *               unit:
 *                 type: string
 *                 description: Updated unit, apartment, or suite number
 *                 example: "Apt 15"
 *               city:
 *                 type: string
 *                 description: Updated city name
 *                 example: "Chicago"
 *               postalCode:
 *                 type: string
 *                 description: Updated postal or ZIP code
 *                 example: "60601"
 *               province:
 *                 type: string
 *                 description: Updated province or state
 *                 example: "Illinois"
 *               latitude:
 *                 type: string
 *                 description: Updated latitude coordinate
 *                 example: "41.8781"
 *               longitude:
 *                 type: string
 *                 description: Updated longitude coordinate
 *                 example: "-87.6298"
 *           example:
 *             label: "Home 02"
 *             address_lookup: "address_lookup 02"
 *             street: "456 Oak Avenue"
 *             unit: "Apt 15"
 *             city: "Chicago"
 *             postalCode: "60601"
 *             province: "Illinois"
 *             latitude: "41.8781"
 *             longitude: "-87.6298"
 *     responses:
 *       200:
 *         description: Address updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   format: uuid
 *                   example: "883b81d1-9456-427f-aacc-762da63c6f1c"
 *                 userId:
 *                   type: string
 *                   format: uuid
 *                   example: "7111a2ba-3d6f-4d55-89f1-9829e54c264f"
 *                 label:
 *                   type: string
 *                   example: "Home 02"
 *                 address_lookup:
 *                   type: string
 *                   example: "address_lookup 02"
 *                 street:
 *                   type: string
 *                   example: "456 Oak Avenue"
 *                 unit:
 *                   type: string
 *                   example: "Apt 15"
 *                 city:
 *                   type: string
 *                   example: "Chicago"
 *                 postalCode:
 *                   type: string
 *                   example: "60601"
 *                 province:
 *                   type: string
 *                   example: "Illinois"
 *                 latitude:
 *                   type: string
 *                   example: "41.8781"
 *                 longitude:
 *                   type: string
 *                   example: "-87.6298"
 *       400:
 *         description: Invalid input data or validation error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Invalid postal code format"
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *       404:
 *         description: Address not found or does not belong to the authenticated user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Address not found or access denied"
 */

addressRouter.put('/update/:id', authMiddleware, (req, res) => addressController.updateAddress(req, res));

/**
 * @swagger
 * /addresses/delete/{id}:
 *   delete:
 *     summary: Permanently delete a specific address
 *     description: Removes an address from the user's account. This action cannot be undone.
 *     tags: [Address]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Unique identifier of the address to delete
 *         example: "883b81d1-9456-427f-aacc-762da63c6f1c"
 *     responses:
 *       204:
 *         description: Address deleted successfully (no content returned)
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Authentication required"
 *       404:
 *         description: Address not found or does not belong to the authenticated user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Address not found or access denied"
 *       409:
 *         description: Cannot delete the only remaining address
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Cannot delete the last remaining address"
 */

addressRouter.delete('/delete/:id', authMiddleware, (req, res) => addressController.deleteAddress(req, res));

/**
 * @swagger
 * /addresses/default/{id}:
 *   patch:
 *     summary: Set a specific address as the user's default address
 *     description: Updates the specified address to be the default address for the authenticated user. The previous default address will no longer be marked as default.
 *     tags: [Address]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Unique identifier of the address to set as default
 *         example: "883b81d1-9456-427f-aacc-762da63c6f1c"
 *     responses:
 *       200:
 *         description: Address set as default successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Address set as default successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                       example: "883b81d1-9456-427f-aacc-762da63c6f1c"
 *                     isDefault:
 *                       type: boolean
 *                       example: true
 *                     previousDefaultId:
 *                       type: string
 *                       format: uuid
 *                       example: "660f9511-f3ac-52e5-b827-557766551111"
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *       404:
 *         description: Address not found or does not belong to the authenticated user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Address not found or access denied"
 */
addressRouter.patch('/default/:id', authMiddleware, (req, res) => addressController.setDefaultAddress(req, res));

export default addressRouter;