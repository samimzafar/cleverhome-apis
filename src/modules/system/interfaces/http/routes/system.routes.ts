// src/modules/system/infrastructure/http/routes/system.routes.ts
import { Router } from 'express';
import { authMiddleware } from '../../../../../middleware/auth.middleware';
import { SystemRepository } from '../../../infrastructure/repositories/prisma-system.repository';
import { SubSystemRepository } from '../../../infrastructure/repositories/prisma-subsystem.repository';
import { PrismaAddressRepository } from '../../../../user/infrastructure/repositories/address.repository';
import { UserSelectedSystemRepositoryImpl } from '../../../infrastructure/repositories/prisma-userSelectedSystems.repository';
import { PrismaUserRepository } from '../../../../user/infrastructure/repositories/prisma-user.repository';
import { TaskRepositoryImpl } from '../../../../task/infrastructure/repositories/prisma-task.repository';
import { CreateSystemUseCase } from '../../../application/usecases/create-system.usecase';
import { GetAllSystemsUseCase } from '../../../application/usecases/get-system.usecase';
import { CreateSubSystemUseCase } from '../../../application/usecases/create-subsystem.usecase';
import { GetSubSystemsBySystemUseCase } from '../../../application/usecases/get-subsystem.usecase';
import { CreateUserSelectedSystemUseCase } from '../../../application/usecases/create-user-selected-systems.usecase';
import { GetUserSelectedSystemsByAddressUseCase } from '../../../application/usecases/get-user-selected-system.usecase';
import { SystemController } from '../controllers/system.controller';
import { UserSelectedSystemsController } from '../controllers/user-selected-system-by-address.controller';
import { SetDefaultAddressUseCase } from '../../../../user/application/usecases/address/set-default-address.usecase';

const router = Router();

// Initialize repositories
const systemRepository = new SystemRepository();
const subSystemRepository = new SubSystemRepository();
const userSelectedSystemRepository = new UserSelectedSystemRepositoryImpl();
const addressRepository = new PrismaAddressRepository();
const userRepository = new PrismaUserRepository();
const taskRepository = new TaskRepositoryImpl();

// Initialize system and subsystem use cases
const createSystemUseCase = new CreateSystemUseCase(systemRepository);
const getAllSystemsUseCase = new GetAllSystemsUseCase(systemRepository);
const createSubSystemUseCase = new CreateSubSystemUseCase(subSystemRepository, systemRepository);
const getSubSystemsBySystemUseCase = new GetSubSystemsBySystemUseCase(subSystemRepository);

// Initialize user-selected-system use cases
const createUserSelectedSystemUseCase = new CreateUserSelectedSystemUseCase(
  userSelectedSystemRepository,
  systemRepository,
  subSystemRepository,
  addressRepository
);
const getUserSelectedSystemsByAddressUseCase = new GetUserSelectedSystemsByAddressUseCase(
  userSelectedSystemRepository,
  taskRepository,
  addressRepository,
  userRepository
);

const setDefaultAddressUseCase = new SetDefaultAddressUseCase(addressRepository);

// Initialize controllers
// Initialize controllers
const systemController = new SystemController(
  createSystemUseCase,
  getAllSystemsUseCase,
  createSubSystemUseCase,
  getSubSystemsBySystemUseCase
);

const userSelectedSystemsController = new UserSelectedSystemsController(
  createUserSelectedSystemUseCase,
  getUserSelectedSystemsByAddressUseCase,
  setDefaultAddressUseCase
);

router.post(
  '/create-system',
  authMiddleware,
  (req, res) => systemController.createSystem(req, res)
);

/**
 * @swagger
 * /systems/get-all-systems:
 *   get:
 *     summary: Retrieve all available systems
 *     description: Returns a comprehensive list of all systems available in the platform, including both system templates and user-created systems. Results can be filtered by category and include usage statistics.
 *     tags: [Systems]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [HVAC, PLUMBING, ELECTRICAL, SECURITY, APPLIANCES, LANDSCAPING, OTHER]
 *         description: Filter systems by category
 *         example: "HVAC"
 *       - in: query
 *         name: includeStats
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include usage statistics for each system
 *         example: true
 *     responses:
 *       200:
 *         description: Systems retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         example: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *                       name:
 *                         type: string
 *                         example: "Test"
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         example: "2025-05-21T20:00:28.606Z"
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                         example: "2025-05-21T20:00:28.606Z"
 *                       systemId:
 *                         type: string
 *                         example: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *                       hasSubsystems:
 *                         type: boolean
 *                         example: true
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *       500:
 *         description: Internal server error occurred while retrieving systems
  */
router.get(
  '/get-all-systems',
  authMiddleware,
  (req, res) => systemController.getAllSystems(req, res)
);

/**
 * @swagger
 * /systems/get-subsystems/{systemId}:
 *   get:
 *     summary: Retrieve all subsystems for a specific system
 *     description: Returns a list of all subsystems belonging to a specific system, or all subsystems if 'all' is specified as the systemId. Includes detailed information about each subsystem component.
 *     tags: [Systems]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: systemId
 *         required: true
 *         schema:
 *           type: string
 *         description: Unique identifier of the system ('all' to retrieve all subsystems across systems)
 *         example: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *       - in: query
 *         name: includeSystem
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include parent system information in the response
 *         example: true
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *         description: Filter subsystems by type
 *         example: "THERMOSTAT"
 *     responses:
 *       200:
 *         description: Subsystems retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         example: "8db6db22-a55c-4c95-8de4-0100ba18b376"
 *                       name:
 *                         type: string
 *                         example: "test-subsystem 02"
 *                       systemId:
 *                         type: string
 *                         example: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         example: "2025-05-21T20:01:29.947Z"
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                         example: "2025-05-21T20:01:29.947Z"
 *       400:
 *         description: Invalid system ID or query parameters
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "error"
 *                 error:
 *                   type: string
 *                   example: "Invalid system ID format"
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *       500:
 *         description: Internal server error occurred while retrieving subsystems
  */
router.get(
  '/get-subsystems/:systemId',
  authMiddleware,
  (req, res) => systemController.getSubSystemsBySystem(req, res)
);


router.post(
  '/create-subsystem/:systemId',
  authMiddleware,
  (req, res) => systemController.createSubSystem(req, res)
);

/**
 * @swagger
 * /systems/add-systems:
 *   post:
 *     summary: Add system and subsystem selection for a user and address
 *     description: Associates a specific system and optional subsystem with a user's address. Returns existing selection if already exists, or creates new selection.
 *     tags: [User Selected Systems]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [systemId, addressId]
 *             properties:
 *               systemId:
 *                 type: string
 *                 format: uuid
 *                 description: Unique identifier of the system to associate
 *                 example: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *               subSystemId:
 *                 type: string
 *                 format: uuid
 *                 description: Optional unique identifier of the subsystem to associate
 *                 example: "8db6db22-a55c-4c95-8de4-0100ba18b376"
 *               addressId:
 *                 type: string
 *                 format: uuid
 *                 description: Unique identifier of the address where systems are located
 *                 example: "3f403484-afe3-4c3d-b297-65a6d856e52a"
 *           example:
 *             systemId: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *             subSystemId: "8db6db22-a55c-4c95-8de4-0100ba18b376"
 *             addressId: "3f403484-afe3-4c3d-b297-65a6d856e52a"
 *     responses:
 *       200:
 *         description: User selected system created successfully or existing selection returned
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
 *                   enum: ["New selection created", "Existing selection returned"]
 *                   example: "Existing selection returned"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                       example: "aacf1499-b4b6-4747-baee-a327d8ba52e2"
 *                     userId:
 *                       type: string
 *                       format: uuid
 *                       example: "7111a2ba-3d6f-4d55-89f1-9829e54c264f"
 *                     systemId:
 *                       type: string
 *                       format: uuid
 *                       example: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *                     subSystemId:
 *                       type: string
 *                       format: uuid
 *                       nullable: true
 *                       example: "8db6db22-a55c-4c95-8de4-0100ba18b376"
 *                     addressId:
 *                       type: string
 *                       format: uuid
 *                       example: "3f403484-afe3-4c3d-b297-65a6d856e52a"
 *                     system:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                           format: uuid
 *                           example: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *                         name:
 *                           type: string
 *                           example: "Test"
 *                         createdAt:
 *                           type: string
 *                           format: date-time
 *                           example: "2025-05-21T20:00:28.606Z"
 *                         updatedAt:
 *                           type: string
 *                           format: date-time
 *                           example: "2025-05-21T20:00:28.606Z"
 *                     subSystem:
 *                       type: object
 *                       nullable: true
 *                       properties:
 *                         id:
 *                           type: string
 *                           format: uuid
 *                           example: "8db6db22-a55c-4c95-8de4-0100ba18b376"
 *                         name:
 *                           type: string
 *                           example: "test-subsystem 02"
 *                         systemId:
 *                           type: string
 *                           format: uuid
 *                           example: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *                         createdAt:
 *                           type: string
 *                           format: date-time
 *                           example: "2025-05-21T20:01:29.947Z"
 *                         updatedAt:
 *                           type: string
 *                           format: date-time
 *                           example: "2025-05-21T20:01:29.947Z"
 *                     address:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                           format: uuid
 *                           example: "3f403484-afe3-4c3d-b297-65a6d856e52a"
 *                         label:
 *                           type: string
 *                           example: "Home 01"
 *                         street:
 *                           type: string
 *                           example: "123 Maple Street"
 *                         unit:
 *                           type: string
 *                           nullable: true
 *                           example: "Suite 200"
 *                         city:
 *                           type: string
 *                           example: "Springfield"
 *                         postalCode:
 *                           type: string
 *                           example: "12345"
 *                         province:
 *                           type: string
 *                           example: "Illinois"
 *                         latitude:
 *                           type: string
 *                           example: "39.7817"
 *                         longitude:
 *                           type: string
 *                           example: "-89.6501"
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: "2025-05-21T20:03:26.785Z"
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: "2025-05-21T20:03:26.785Z"
 *       400:
 *         description: Invalid input data, validation error, or business rule violation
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
 *                   example: "System ID and Address ID are required and must be valid"
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *       500:
 *         description: Internal server error occurred while adding systems
 * */
router.post(
  '/add-systems',
  authMiddleware,
  (req, res) => userSelectedSystemsController.createUserSelectedSystem(req, res)
);

/**
 * @swagger
 * /systems/get-selected-systems:
 *   get:
 *     summary: Get user selected systems grouped by address with related tasks
 *     description: Returns user-selected systems for a specific address, including associated tasks, system details, and address information. Provides comprehensive view of all systems and their current maintenance status at a location.
 *     tags: [User Selected Systems]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: addressId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Unique identifier of the address to get systems for
 *         example: "3f403484-afe3-4c3d-b297-65a6d856e52a"
 *     responses:
 *       200:
 *         description: User selected systems and related data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     systems:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                             example: "afe19707-9860-4cc8-9ff1-0e5c64ebe387"
 *                           name:
 *                             type: string
 *                             example: "Test"
 *                           subSystems:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 id:
 *                                   type: string
 *                                   format: uuid
 *                                   example: "8db6db22-a55c-4c95-8de4-0100ba18b376"
 *                                 name:
 *                                   type: string
 *                                   example: "test-subsystem 02"
 *                     tasks:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                             example: "e0b9f6d7-081b-46ef-b55c-99b36578b0a1"
 *                           title:
 *                             type: string
 *                             example: "Test Task 2"
 *                           date:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-05-02T05:28:00.000Z"
 *                           time:
 *                             type: string
 *                             example: "01:28 am"
 *                           repeat:
 *                             type: string
 *                             enum: [DAILY, WEEKLY, MONTHLY, YEARLY, CUSTOM]
 *                             example: "CUSTOM"
 *                           customRepeatDays:
 *                             type: array
 *                             items:
 *                               type: string
 *                             nullable: true
 *                             example: ["0", "3", "5"]
 *                           customRepeatInterval:
 *                             type: integer
 *                             nullable: true
 *                             example: 2
 *                           status:
 *                             type: string
 *                             enum: [PENDING, IN_PROGRESS, COMPLETED, CANCELLED, OVERDUE]
 *                             example: "PENDING"
 *                           userSelectedSystemId:
 *                             type: string
 *                             format: uuid
 *                             example: "aacf1499-b4b6-4747-baee-a327d8ba52e2"
 *                           system:
 *                             type: string
 *                             example: "Test"
 *                           subSystem:
 *                             type: string
 *                             nullable: true
 *                             example: "test-subsystem 02"
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-05-21T20:05:12.502Z"
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-05-21T20:05:12.502Z"
 *                     addresses:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                             example: "3f403484-afe3-4c3d-b297-65a6d856e52a"
 *                           label:
 *                             type: string
 *                             example: "Home 01"
 *                           street:
 *                             type: string
 *                             example: "123 Maple Street"
 *                           unit:
 *                             type: string
 *                             nullable: true
 *                             example: "Suite 200"
 *                           city:
 *                             type: string
 *                             example: "Springfield"
 *                           postalCode:
 *                             type: string
 *                             example: "12345"
 *                           province:
 *                             type: string
 *                             example: "Illinois"
 *                           latitude:
 *                             type: string
 *                             example: "39.7817"
 *                           longitude:
 *                             type: string
 *                             example: "-89.6501"
 *                     user:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                           format: uuid
 *                           example: "7111a2ba-3d6f-4d55-89f1-9829e54c264f"
 *                         email:
 *                           type: string
 *                           format: email
 *                           example: "soban@buildmeapp.io"
 *       400:
 *         description: Invalid query parameters or missing required addressId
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
 *                   example: "addressId is required and must be a valid UUID"
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *       404:
 *         description: Address not found or no systems associated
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
 *                   example: "No systems found for the specified address"
 *       500:
 *         description: Internal server error occurred while retrieving systems
*/
router.get(
  '/get-selected-systems',
  authMiddleware,
  (req, res) => userSelectedSystemsController.getUserSelectedSystemsByAddress(req, res)
);

export default router;