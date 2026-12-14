-- Friends and shared wins (docs/specs/friends/friends.md, docs/specs/wins/collaboration.md).

CREATE TYPE "FriendRequestStatus" AS ENUM ('PENDING', 'ACCEPTED');
CREATE TYPE "CollaborationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- One row per pair of users: a pending request, or (once accepted) the friendship.
CREATE TABLE "FriendRequest" (
    "id" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "status" "FriendRequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "FriendRequest_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "FriendRequest_not_self" CHECK ("fromUserId" <> "toUserId")
);
CREATE UNIQUE INDEX "FriendRequest_pair_key"
    ON "FriendRequest"(LEAST("fromUserId", "toUserId"), GREATEST("fromUserId", "toUserId"));
CREATE INDEX "FriendRequest_toUserId_status_idx" ON "FriendRequest"("toUserId", "status");
CREATE INDEX "FriendRequest_fromUserId_status_idx" ON "FriendRequest"("fromUserId", "status");
ALTER TABLE "FriendRequest" ADD CONSTRAINT "FriendRequest_fromUserId_fkey"
    FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FriendRequest" ADD CONSTRAINT "FriendRequest_toUserId_fkey"
    FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A friend tagged on a win, and their answer.
CREATE TABLE "WinCollaborator" (
    "winId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "CollaborationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "WinCollaborator_pkey" PRIMARY KEY ("winId", "userId")
);
CREATE INDEX "WinCollaborator_userId_status_idx" ON "WinCollaborator"("userId", "status");
ALTER TABLE "WinCollaborator" ADD CONSTRAINT "WinCollaborator_winId_fkey"
    FOREIGN KEY ("winId") REFERENCES "Win"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WinCollaborator" ADD CONSTRAINT "WinCollaborator_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
