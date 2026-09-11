-- CreateTable
CREATE TABLE "AgentActionLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT,
    "role" TEXT NOT NULL,
    "graph" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "argsJson" TEXT,
    "resultJson" TEXT,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentActionLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AgentActionLog_companyId_createdAt_idx" ON "AgentActionLog"("companyId", "createdAt");
CREATE INDEX "AgentActionLog_userId_createdAt_idx" ON "AgentActionLog"("userId", "createdAt");

ALTER TABLE "AgentActionLog" ADD CONSTRAINT "AgentActionLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgentActionLog" ADD CONSTRAINT "AgentActionLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AgentActionLog" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "AgentActionLog" FROM anon;
REVOKE ALL ON TABLE "AgentActionLog" FROM authenticated;
