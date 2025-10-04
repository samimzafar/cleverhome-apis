-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "systems"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_subSystemId_fkey" FOREIGN KEY ("subSystemId") REFERENCES "sub_systems"("id") ON DELETE SET NULL ON UPDATE CASCADE;
