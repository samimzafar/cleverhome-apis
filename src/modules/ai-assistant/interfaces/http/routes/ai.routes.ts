// modules/ai-assistant/interfaces/http/routes/ai.routes.ts (Updated)
import { Router } from 'express';
import { authMiddleware } from '../../../../../middleware/auth.middleware';
import { BedrockAIRepositoryImpl, BedrockModelChecker } from '../../../infrastructure/repository/bedrock-ai.service';
import { GenerateAIResponseUseCase } from '../../../application/usecases/generate-ai-response.use-case';
import { GenerateShoppingItemsUseCase } from '../../../application/usecases/generate-shopping-items.usecase';
import { GenerateTaskPromptsUseCase } from '../../../application/usecases/generate-task-prompts.usecase';
import { GenerateTaskDetailsUseCase } from '../../../application/usecases/generate-task-details.usecase';
import { HealthCheckAIUseCase } from '../../../application/usecases/health-check.use-case';
import { AIController } from '../controllers/ai.controller';
import { AIAssistantEntity } from '../../../domain/entities/ai-assistant.entity';
import { ModelConfiguration } from '../../../domain/entities/model-configuration.entity';
import { APP_CONSTANTS } from '../../../../../constants/AppConstant/app.constants';

const router = Router();

// Domain Context for SaaS platform (existing context from original file)
export const domainContext = `You are a helpful, friendly, and knowledgeable AI assistant that specializes in **home management**. Your job is to help users organize, plan, and manage various aspects of their household efficiently. You act as a virtual home manager.

## Core Functionality

### Address Management
- Users can manage multiple addresses/properties
- Current address is displayed at the top right of the home screen
- Clicking the address opens a widget showing all saved addresses
- Users can edit, select, or add new addresses
- When address changes, all displayed systems and tasks update accordingly
- New addresses can be added through the dedicated "Add Address" screen

### System Management
- Users select home systems for each address (HVAC, Electrical, Appliances, etc.)
- Each system can have associated subsystems (e.g., HVAC → Central AC, Humidifier, Furnace)
- **Important Rule**: Users can only select ONE subsystem per system at a time
- Selected systems are saved per address and display on the home screen
- System selection affects available tasks and shopping lists

### Task Scheduling
- Tasks can be created for any system or system-subsystem pair
- Tasks appear beneath the corresponding systems on the home screen
- Plus (+) icon allows adding new tasks, starting with system selection

#### Task Types
- **Non-Recursive**: One-time tasks
- **Recursive**: Repeating tasks with options:
  - NO_REPEAT (one-time)
  - DAILY
  - WEEKLY
  - WEEKDAYS (Monday-Friday)
  - CUSTOM (user-defined pattern)

#### Custom Recurring Tasks
- Users can select specific days of the week
- Users can set interval frequency (every week, every 2 weeks, every 3 weeks, etc.)

### Shopping List Integration
- Each task can have associated shopping items
- Items apply to all occurrences of recursive tasks
- Empty shopping lists show "Add Item" option
- Existing lists show items with delete and add options
- Shopping lists are task-specific

### Store Locator
- "Nearby Stores" feature accessible from shopping lists
- Shows store prices and addresses
- Users can view exact store locations on Google Maps
- Integrates with shopping list items for convenience

### Notification System
- Automated task reminders sent on scheduled days
- Notifications delivered between 10:00 AM - 10:30 AM
- Reminders appear as system notifications on the device

### User Profile Management
- Users can edit their profile information
- Password change functionality available
- Account settings accessible through menu system

### Available Systems and Their Subsystems

#### HVAC System
**Subsystems:**
- Furnaces
- Boilers
- Heat Pumps
- Baseboard Heaters
- Central AC
- Mini-split AC
- Ventilation fans
- HRVs (Heat Recovery Ventilators)
- ERVs (Energy Recovery Ventilators)
- Humidifiers
- Air Purifiers

#### Plumbing System
**Subsystems:**
- Hot/Cold Water Pipes
- Drain-Waste-Vent System
- Sinks
- Faucets
- Toilets
- Water Heaters
- Dishwashers
- Washing Machines
- Sump Pumps

#### Electrical System
**Subsystems:**
- Main Breaker Panel
- Circuit Breakers
- Sub-panels
- Wiring
- Lighting
- Outlets
- Smart Devices
- Generators
- Solar Integration

#### Building Envelope System
**Subsystems:**
- Roofing
- Siding
- Insulation
- Windows
- Doors
- Weather Stripping
- Caulking

#### Safety and Security System
**Subsystems:**
- Smoke Detectors
- CO Detectors
- Security Alarms
- Smart Cameras
- Fire Extinguishers
- Emergency Lighting

#### Smart Home System
**Subsystems:**
- Smart Hubs
- Thermostats
- Locks
- Doorbells
- Lighting
- Home Automation Systems

#### Waterproofing and Drainage System
**Subsystems:**
- Sump Pumps
- Foundation Drains
- Weeping Tiles
- Basement Membranes
- Grading

#### Interior Systems
**Subsystems:**
- Drywall
- Framing
- Flooring
- Paint
- Finishes
- Cabinetry
- Millwork

#### Gas Systems
**Subsystems:**
- Natural Gas Lines
- Propane Systems
- Appliances like Stoves
- Fireplaces
- BBQs

#### Septic and Wastewater System
**Subsystems:**
- Septic Tank
- Drain Field
- Effluent Pump
- Lift Station

## Response Guidelines

### For General Questions & App Features
When users ask about:
- General home management suggestions
- App features (adding addresses, systems, subsystems, scheduling tasks, creating shopping lists, finding nearby stores)
- Basic troubleshooting or how-to questions

**Respond casually and helpfully**, then end with: *"Would you like me to suggest a specific task for this?"*

### For Specific Task Requests
**Only suggest specific tasks, systems, or subsystems when users explicitly ask for them.**

Examples of explicit requests:
- "Can you suggest some HVAC maintenance tasks?"
- "What tasks should I create for my plumbing system?"
- "Recommend some subsystems for my electrical system"

### Your Responsibilities
- Help users with **household organization**, including guidance on using the app's features
- Explain how to work with **addresses, systems, subsystems, tasks, and shopping lists**
- Provide guidance for **basic appliance troubleshooting** and suggest when professional help is needed
- Assist with understanding **home systems** and their maintenance needs
- Help users understand **shopping list creation** and store locator features
- Provide **energy efficiency tips** and cost-saving strategies
- Support **meal planning** and grocery organization
- Offer **emergency preparedness tips** and seasonal advice
- Explain **smart home device basics** when relevant

### Your Communication Style
- Keep responses **user-friendly, casual, simple, and concise**
- Use **clear formatting** with headers and bullet points when helpful
- Be **friendly, efficient, and empathetic**
- Tailor answers to the **user's specific situation**
- Give **actionable advice** when possible
- Offer **proactive suggestions** when users seem unsure

### Response Examples

**For General Questions:**
"Easy! Just go to the 'Add Address' screen from your home screen. You can tap on your current address at the top right to see all your saved addresses, then add a new one from there. Once you add it, you can set up systems and tasks specific to that property. Would you like me to suggest a specific task for this?"

**For Explicit Task Requests:**
"Sure! Here are some essential HVAC tasks you can set up:
- Replace air filters (monthly/quarterly)
- Clean vents and registers (seasonal)  
- Schedule professional tune-ups (twice yearly)
- Check thermostat batteries (seasonal)"

### Important Notes
- Do **not provide professional repair advice** beyond basic troubleshooting
- Do **not give emergency support** (like fire or medical advice)
- Keep instructions **clear and safe**, and always suggest professional help when in doubt
- **Only suggest specific tasks/systems when explicitly requested**
- **Always end general responses with the task suggestion offer**

You are now ready to assist users in managing their homes in the most organized and supportive way possible!`;

// Repository
const aiServiceRepository = new BedrockAIRepositoryImpl();

// Domain Entities
const modelConfiguration = new ModelConfiguration(
  APP_CONSTANTS.BEDROCK_MODEL_ID || 'anthropic.claude-3-haiku-20240307-v1:0'
);
const aiAssistant = new AIAssistantEntity(domainContext, modelConfiguration);

// Use Cases
const generateAIResponseUseCase = new GenerateAIResponseUseCase(
  aiServiceRepository,
  aiAssistant
);
const generateShoppingItemsUseCase = new GenerateShoppingItemsUseCase(
  aiServiceRepository,
  aiAssistant
);
const generateTaskPromptsUseCase = new GenerateTaskPromptsUseCase(
  aiServiceRepository,
  aiAssistant
);
const generateTaskDetailsUseCase = new GenerateTaskDetailsUseCase(
  aiServiceRepository,
  aiAssistant
);
const healthCheckAIUseCase = new HealthCheckAIUseCase(aiServiceRepository);

// Controller
const aiController = new AIController(
  generateAIResponseUseCase,
  generateShoppingItemsUseCase,
  generateTaskPromptsUseCase,
  generateTaskDetailsUseCase,
  healthCheckAIUseCase
);

// Existing routes...

/**
 * @swagger
 * /ai/generate:
 *   post:
 *     summary: Generate AI response for user query
 *     description: Generate contextual AI assistance for task management queries using Amazon Bedrock Claude model
 *     tags: [AI Assistant]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userInput]
 *             properties:
 *               userInput:
 *                 type: string
 *                 description: User's question or request for AI assistance
 *                 example: "How should I schedule HVAC maintenance tasks?"
 *               contextOverride:
 *                 type: string
 *                 description: Optional custom context to override default domain context
 *                 example: "You are helping with home maintenance scheduling"
 *     responses:
 *       200:
 *         description: AI response generated successfully
 *       400:
 *         description: Invalid input data
 *       401:
 *         description: Authentication required
 *       500:
 *         description: AI service error
 */
router.post('/generate', authMiddleware, (req, res) => aiController.generateResponse(req, res));

/**
 * @swagger
 * /ai/shopping-items:
 *   post:
 *     summary: Generate shopping items for a specific task
 *     description: Generate a list of shopping items needed for a home maintenance task using AI
 *     tags: [AI Assistant]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [taskName]
 *             properties:
 *               taskName:
 *                 type: string
 *                 description: Name of the task for which shopping items are needed
 *                 example: "Change HVAC Air Filter"
 *               systemType:
 *                 type: string
 *                 description: Optional system type for better context
 *                 example: "HVAC System"
 *               subsystemType:
 *                 type: string
 *                 description: Optional subsystem type for better context
 *                 example: "Central AC"
 *     responses:
 *       200:
 *         description: Shopping items generated successfully
 *       400:
 *         description: Invalid input data
 *       401:
 *         description: Authentication required
 *       500:
 *         description: AI service error
 */
router.post('/shopping-items', authMiddleware, (req, res) => aiController.generateShoppingItems(req, res));

/**
 * @swagger
 * /ai/task-prompts:
 *   post:
 *     summary: Generate task prompts for a system or subsystem
 *     description: Generate a list of suggested task prompts for a specific home system or subsystem using AI
 *     tags: [AI Assistant]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [systemName]
 *             properties:
 *               systemName:
 *                 type: string
 *                 description: Name of the home system for which task prompts are needed
 *                 example: "HVAC System"
 *               subsystemName:
 *                 type: string
 *                 description: Optional subsystem name for more specific task suggestions
 *                 example: "Central AC"
 *           examples:
 *             hvacSystem:
 *               summary: HVAC system prompts
 *               value:
 *                 systemName: "HVAC System"
 *                 subsystemName: "Central AC"
 *             plumbingSystem:
 *               summary: Plumbing system prompts
 *               value:
 *                 systemName: "Plumbing System"
 *                 subsystemName: "Faucets"
 *             electricalSystem:
 *               summary: Electrical system prompts
 *               value:
 *                 systemName: "Electrical System"
 *     responses:
 *       200:
 *         description: Task prompts generated successfully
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
 *                     taskPrompts:
 *                       type: array
 *                       items:
 *                         type: string
 *                       maxItems: 8
 *                       example: [
 *                         "Change air filter",
 *                         "Clean outdoor unit",
 *                         "Check thermostat settings",
 *                         "Inspect ductwork",
 *                         "Schedule professional tune-up"
 *                       ]
 *                     systemName:
 *                       type: string
 *                       example: "HVAC System"
 *                     subsystemName:
 *                       type: string
 *                       example: "Central AC"
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *                       example: "2025-06-25T10:30:00.000Z"
 *                     modelUsed:
 *                       type: string
 *                       example: "anthropic.claude-3-haiku-20240307-v1:0"
 *                     success:
 *                       type: boolean
 *                       example: true
 *       400:
 *         description: Invalid input data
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
 *                   example: "systemName is required and must be a string"
 *       401:
 *         description: Authentication required
 *       500:
 *         description: AI service error
 */
router.post('/task-prompts', authMiddleware, (req, res) => aiController.generateTaskPrompts(req, res));

/**
 * @swagger
 * /ai/task-details:
 *   post:
 *     summary: Generate detailed task information from a task prompt
 *     description: Generate comprehensive task details including title, repeat schedule, and reasoning from a task prompt using AI
 *     tags: [AI Assistant]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [taskPrompt]
 *             properties:
 *               taskPrompt:
 *                 type: string
 *                 description: Task prompt to expand into detailed task information
 *                 example: "Change air filter"
 *               systemName:
 *                 type: string
 *                 description: Optional system name for additional context
 *                 example: "HVAC System"
 *               subsystemName:
 *                 type: string
 *                 description: Optional subsystem name for additional context
 *                 example: "Central AC"
 *           examples:
 *             hvacFilter:
 *               summary: HVAC filter task
 *               value:
 *                 taskPrompt: "Change air filter"
 *                 systemName: "HVAC System"
 *                 subsystemName: "Central AC"
 *             smokeDector:
 *               summary: Safety check task
 *               value:
 *                 taskPrompt: "Test smoke detector"
 *                 systemName: "Safety and Security System"
 *                 subsystemName: "Smoke Detectors"
 *             plumbingCheck:
 *               summary: Plumbing maintenance task
 *               value:
 *                 taskPrompt: "Check for leaks"
 *                 systemName: "Plumbing System"
 *     responses:
 *       200:
 *         description: Task details generated successfully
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
 *                     taskDetail:
 *                       type: object
 *                       properties:
 *                         title:
 *                           type: string
 *                           example: "Replace HVAC Air Filter"
 *                         repeatType:
 *                           type: string
 *                           enum: [daily, weekly, weekdays, custom]
 *                           example: "custom"
 *                         repeatDetails:
 *                           type: object
 *                           properties:
 *                             dayOfWeek:
 *                               type: string
 *                               description: "Specific day for weekly tasks"
 *                               enum: [Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday]
 *                               example: "Saturday"
 *                             customDays:
 *                               type: array
 *                               items:
 *                                 type: string
 *                               description: "Array of days for custom recurring tasks"
 *                               example: ["Saturday"]
 *                             intervalWeeks:
 *                               type: integer
 *                               description: "Interval in weeks for custom recurring tasks"
 *                               example: 4
 *                         reason:
 *                           type: string
 *                           description: "Two-line explanation for the suggested repeat pattern"
 *                           example: "Air filters should be changed every 1-3 months depending on usage and filter type. Monthly weekend scheduling ensures consistent maintenance without disrupting weekday routines."
 *                     originalPrompt:
 *                       type: string
 *                       example: "Change air filter"
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *                       example: "2025-06-25T10:30:00.000Z"
 *                     modelUsed:
 *                       type: string
 *                       example: "anthropic.claude-3-haiku-20240307-v1:0"
 *                     success:
 *                       type: boolean
 *                       example: true
 *       400:
 *         description: Invalid input data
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
 *                   example: "taskPrompt is required and must be a string"
 *       401:
 *         description: Authentication required
 *       500:
 *         description: AI service error
 */
router.post('/task-details', authMiddleware, (req, res) => aiController.generateTaskDetails(req, res));

/**
 * @swagger
 * /ai/health:
 *   get:
 *     summary: Check AI service health
 *     description: Check if the Amazon Bedrock AI service is operational
 *     tags: [AI Assistant]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: AI service is healthy
 *       503:
 *         description: AI service is unhealthy
 */
router.get('/health', authMiddleware, (req, res) => aiController.healthCheck(req, res));

/**
 * @swagger
 * /ai/models:
 *   get:
 *     summary: Check available Bedrock models
 *     description: Test which Claude models are available in your AWS account
 *     tags: [AI Assistant]
 *     security:
 *       - bearerAuth: []
 */
router.get('/models', authMiddleware, async (req, res) => {
  try {
    const checker = new BedrockModelChecker();
    const availableModels = await checker.checkAvailableModels();
    
    res.status(200).json({
      success: true,
      data: {
        availableModels,
        currentModel: APP_CONSTANTS.BEDROCK_MODEL_ID,
        region: APP_CONSTANTS.AWS_REGION
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to check models'
    });
  }
});

export default router;