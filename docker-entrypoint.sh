#!/bin/sh

echo "Running Prisma Migrate Deploy..."
npx prisma migrate deploy

echo "Starting application with PM2..."
npm start