// config/Stripe/features.ts

// Feature definitions - Updated for your application
export const FEATURES = {
  // Free features (available to everyone)
  AUTH: 'auth',
  ADD_UPDATE_ADDRESS: 'add_update_address',
  SELECT_SYSTEMS: 'select_systems_subsystems',
  CREATE_TASKS: 'create_tasks',
  ITEM_LIST: 'making_item_list',
  NOTIFICATIONS: 'notifications',
  
  // Premium features (paid plans only)
  AI_CHATBOT: 'ai_chatbot',
  NEARBY_STORE_FINDER: 'nearby_store_finder'
} as const;

// ✅ Feature type for TypeScript - THIS IS CRUCIAL
export type FeatureName = typeof FEATURES[keyof typeof FEATURES];

// Plan features mapping
export const PLAN_FEATURES = {
  free: [
    FEATURES.AUTH,
    FEATURES.ADD_UPDATE_ADDRESS,
    FEATURES.SELECT_SYSTEMS,
    FEATURES.CREATE_TASKS,
    FEATURES.ITEM_LIST,
    FEATURES.NOTIFICATIONS
  ] as FeatureName[],
  pro: [
    // All free features
    FEATURES.AUTH,
    FEATURES.ADD_UPDATE_ADDRESS,
    FEATURES.SELECT_SYSTEMS,
    FEATURES.CREATE_TASKS,
    FEATURES.ITEM_LIST,
    FEATURES.NOTIFICATIONS,
    // Plus premium features
    FEATURES.AI_CHATBOT,
    FEATURES.NEARBY_STORE_FINDER
  ] as FeatureName[]
};

// Plan display names
export const PLAN_DISPLAY_NAMES = {
  free: 'Free Plan',
  pro: 'Pro Plan',
  monthly: 'Monthly Premium',
  yearly: 'Yearly Premium'
} as const;

// Feature descriptions for UI/marketing
export const FEATURE_DESCRIPTIONS = {
  [FEATURES.AUTH]: 'User authentication and account management',
  [FEATURES.ADD_UPDATE_ADDRESS]: 'Add and update delivery addresses',
  [FEATURES.SELECT_SYSTEMS]: 'Select and configure systems/subsystems',
  [FEATURES.CREATE_TASKS]: 'Create and manage tasks',
  [FEATURES.ITEM_LIST]: 'Create and manage item lists',
  [FEATURES.NOTIFICATIONS]: 'Receive notifications and updates',
  [FEATURES.AI_CHATBOT]: 'AI-powered chatbot assistance',
  [FEATURES.NEARBY_STORE_FINDER]: 'Find nearby stores for products'
} as const;

// Usage limits for free plan (optional)
export const FEATURE_LIMITS = {
  free: {
    max_tasks: 10,
    max_addresses: 2,
    max_item_lists: 3
  },
  pro: {
    max_tasks: -1, // unlimited
    max_addresses: -1, // unlimited
    max_item_lists: -1 // unlimited
  }
} as const;