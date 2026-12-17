-- CreateTable
CREATE TABLE "home_widgets" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT,
    "config" JSONB NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "home_widgets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "home_widgets_enabled_sortOrder_idx" ON "home_widgets"("enabled", "sortOrder");
