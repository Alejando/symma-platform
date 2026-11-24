-- CreateTable
CREATE TABLE "login_attempts" (
    "id" TEXT NOT NULL,
    "client_key" TEXT NOT NULL,
    "failed_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "login_attempts_client_key_failed_at_idx" ON "login_attempts"("client_key", "failed_at");

-- CreateIndex
CREATE INDEX "login_attempts_failed_at_idx" ON "login_attempts"("failed_at");
