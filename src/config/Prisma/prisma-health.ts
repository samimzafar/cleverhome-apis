import { prisma } from './prisma';
import { PrismaClientInitializationError } from '@prisma/client/runtime/library';

export async function assertPrismaConnection(): Promise<void> {
  try {
    await prisma.$connect();
    
    // Additional validation - verify we can actually query the database
    await prisma.$queryRaw`SELECT 1 as connection_test`;
    
    console.log('✅ Database connection successful');
  } catch (error) {
    console.error('❌ Database connection failed');

    if (error instanceof PrismaClientInitializationError) {
      console.error(`Database initialization error: ${error.message}`);
      console.error(`Error code: ${error.errorCode}`);
    } else if (error instanceof Error) {
      console.error(`Database error: ${error.message}`);
    }

    // Rethrow to allow the bootstrap process to handle it
    throw new Error('Failed to establish database connection');
  }
}

// More comprehensive database health check that returns a boolean instead of exiting
// export async function checkDatabaseHealth(): Promise<boolean> {
//   try {
//     await prisma.$queryRaw`SELECT 1 as database_health_check`;
//     return true;
//   } catch (error) {
//     console.error('Database health check failed:', error);
//     return false;
//   }
// }