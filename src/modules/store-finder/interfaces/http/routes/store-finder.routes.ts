import { Router } from 'express';
import { StoreFinderController } from '../controllers/store-finder.controller';
import { FindStoresWithItemUseCase } from '../../../application/usecases/find-stores-with-item.use-case';
import { SerpApiStoreFinderRepository } from '../../../infrastructure/repository/serpapi-store-finder.repository';

const router = Router();

// Dependency injection
const storeFinderRepository = new SerpApiStoreFinderRepository();
const findStoresWithItemUseCase = new FindStoresWithItemUseCase(storeFinderRepository);
const storeFinderController = new StoreFinderController(findStoresWithItemUseCase);

/**
 * @swagger
 * components:
 *   schemas:
 *     FindStoresRequest:
 *       type: object
 *       required:
 *         - itemName
 *         - latitude
 *         - longitude
 *       properties:
 *         itemName:
 *           type: string
 *           description: Name of the item to search for
 *           example: "iPhone 15"
 *           minLength: 1
 *           maxLength: 100
 *         latitude:
 *           type: number
 *           description: Latitude coordinate
 *           example: 40.7128
 *           minimum: -90
 *           maximum: 90
 *         longitude:
 *           type: number
 *           description: Longitude coordinate
 *           example: -74.0060
 *           minimum: -180
 *           maximum: 180
 *         address:
 *           type: string
 *           description: Human-readable address (optional)
 *           example: "New York, NY"
 *         radius:
 *           type: number
 *           description: Search radius in miles
 *           example: 25
 *           minimum: 1
 *           maximum: 100
 *           default: 25
 *     
 *     Store:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           description: Store identifier
 *           example: "apple_store_1"
 *         name:
 *           type: string
 *           description: Store name
 *           example: "Apple Store"
 *         address:
 *           type: string
 *           description: Store address
 *           example: "767 5th Ave, New York, NY 10153"
 *         latitude:
 *           type: number
 *           description: Store latitude
 *           example: 40.7128
 *         longitude:
 *           type: number
 *           description: Store longitude
 *           example: -74.0060
 *         distance:
 *           type: number
 *           description: Distance from search location in miles
 *           example: 2.5
 *           nullable: true
 *         phone:
 *           type: string
 *           description: Store phone number
 *           example: "+1-212-336-1440"
 *           nullable: true
 *         website:
 *           type: string
 *           description: Store website URL
 *           example: "https://apple.com"
 *           nullable: true
 *     
 *     ItemPrice:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           description: Item price identifier
 *           example: "apple_store_iphone15_1"
 *         itemName:
 *           type: string
 *           description: Name of the item
 *           example: "iPhone 15"
 *         price:
 *           type: number
 *           description: Item price
 *           example: 799.99
 *         currency:
 *           type: string
 *           description: Price currency
 *           example: "USD"
 *         availability:
 *           type: boolean
 *           description: Item availability status
 *           example: true
 *         store:
 *           $ref: '#/components/schemas/Store'
 *         lastUpdated:
 *           type: string
 *           format: date-time
 *           description: Last updated timestamp
 *           example: "2024-01-15T10:30:00.000Z"
 *     
 *     FindStoresResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           description: Request success status
 *           example: true
 *         data:
 *           type: object
 *           properties:
 *             itemName:
 *               type: string
 *               description: Searched item name
 *               example: "iPhone 15"
 *             searchLocation:
 *               type: object
 *               properties:
 *                 latitude:
 *                   type: number
 *                   example: 40.7128
 *                 longitude:
 *                   type: number
 *                   example: -74.0060
 *                 address:
 *                   type: string
 *                   example: "New York, NY"
 *             results:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/ItemPrice'
 *             searchedAt:
 *               type: string
 *               format: date-time
 *               description: Search timestamp
 *               example: "2024-01-15T10:30:00.000Z"
 *             fromCache:
 *               type: boolean
 *               description: Whether result was served from cache
 *               example: false
 *     
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         message:
 *           type: string
 *           example: "Validation error"
 *         errors:
 *           type: array
 *           items:
 *             type: string
 *           example: ["Item name is required"]
 */

/**
 * @swagger
 * /near-by-store/find:
 *   post:
 *     summary: Find nearby stores with item prices
 *     description: Search for stores near a specific location that have a particular item with prices. Results are cached for 30 days for improved performance.
 *     tags:
 *       - Store Finder
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/FindStoresRequest'
 *           examples:
 *             iPhone search:
 *               summary: Search for iPhone in New York
 *               value:
 *                 itemName: "iPhone 15"
 *                 latitude: 40.7589
 *                 longitude: -73.9851
 *                 address: "Times Square, New York, NY"
 *                 radius: 10
 *             Laptop search:
 *               summary: Search for MacBook in Los Angeles
 *               value:
 *                 itemName: "MacBook Pro"
 *                 latitude: 34.0522
 *                 longitude: -118.2437
 *                 address: "Los Angeles, CA"
 *                 radius: 25
 *             Gaming console:
 *               summary: Search for PlayStation in Chicago
 *               value:
 *                 itemName: "PlayStation 5"
 *                 latitude: 41.8781
 *                 longitude: -87.6298
 *                 radius: 15
 *     responses:
 *       200:
 *         description: Successfully found stores with item prices
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/FindStoresResponse'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/find', (req, res, next) => 
  storeFinderController.findStores(req, res, next)
);

/**
 * @swagger
 * /near-by-store/health:
 *   get:
 *     summary: Health check for store finder service
 *     description: Check if the store finder service is running and cache is operational
 *     tags:
 *       - Health Check
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "OK"
 *                 service:
 *                   type: string
 *                   example: "Store Finder"
 *                 cache:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       example: "operational"
 *                     stats:
 *                       type: object
 *                       properties:
 *                         keys:
 *                           type: number
 *                           example: 42
 *                         hits:
 *                           type: number
 *                           example: 156
 *                         misses:
 *                           type: number
 *                           example: 23
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                   example: "2024-01-15T10:30:00.000Z"
 */
router.get('/health', (req, res) => {
  try {
    const cacheStats = storeFinderRepository.getCacheStats();
    res.json({
      status: 'OK',
      service: 'Store Finder',
      cache: {
        status: 'operational',
        stats: cacheStats
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      service: 'Store Finder',
      error: 'Cache unavailable',
      timestamp: new Date().toISOString()
    });
  }
});

export { router as storeFinderRoutes };