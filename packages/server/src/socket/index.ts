import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { redis } from '../config/redis';
import { config } from '../config';
import { logger } from '../utils/logger';
import { voteService } from '../services/vote.service';
import { SOCKET_EVENTS, SOCKET_ROOMS } from '@gala/shared/constants';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  InterServerEvents,
  SocketData,
  VoteSubmitPayload,
  JoinPayload,
  AckCallback,
  VoteCategory,
  ConnectionAckPayload,
} from '@gala/shared/types';

export type GalaSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
export type GalaServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

let io: GalaServer;

/**
 * Initialize Socket.io server
 */
export async function initializeSocket(httpServer: HttpServer): Promise<GalaServer> {
  io = new Server(httpServer, {
    cors: {
      origin: config.corsOrigins,
      credentials: true,
    },
    pingTimeout: config.socket.pingTimeout,
    pingInterval: config.socket.pingInterval,
    maxHttpBufferSize: config.socket.maxHttpBufferSize,
  });

  // Set up Redis adapter for horizontal scaling
  const pubClient = redis.duplicate();
  const subClient = redis.duplicate();

  await Promise.all([pubClient.connect(), subClient.connect()]);

  io.adapter(createAdapter(pubClient, subClient));

  // Connection handler
  io.on('connection', handleConnection);

  logger.info('Socket.io server initialized');

  return io;
}

/**
 * Handle new socket connection
 */
function handleConnection(socket: GalaSocket): void {
  logger.info({ socketId: socket.id }, 'New socket connection');

  // Join event
  socket.on(SOCKET_EVENTS.CONNECTION_JOIN, (data: JoinPayload, callback: AckCallback<ConnectionAckPayload>) => {
    handleJoin(socket, data, callback);
  });

  // Vote submit event
  socket.on(SOCKET_EVENTS.VOTE_SUBMIT, (data: VoteSubmitPayload, callback: AckCallback<{ newCount: number }>) => {
    handleVoteSubmit(socket, data, callback);
  });

  // Ping event (custom heartbeat)
  socket.on(SOCKET_EVENTS.CONNECTION_PING, () => {
    socket.emit(SOCKET_EVENTS.CONNECTION_PONG as any);
  });

  // Sync request
  socket.on(SOCKET_EVENTS.SYNC_REQUEST, () => {
    handleSyncRequest(socket);
  });

  // Disconnect handler
  socket.on('disconnect', (reason) => {
    handleDisconnect(socket, reason);
  });

  // Error handler
  socket.on('error', (error) => {
    logger.error({ socketId: socket.id, error }, 'Socket error');
  });
}

/**
 * Handle user join
 */
async function handleJoin(
  socket: GalaSocket,
  data: JoinPayload,
  callback: AckCallback<ConnectionAckPayload>
): Promise<void> {
  try {
    const { userId, userName, role } = data;

    // Store user data in socket
    socket.data.userId = userId;
    socket.data.userName = userName;
    socket.data.role = role;
    socket.data.connectedAt = new Date();
    socket.data.sessionId = socket.id;

    // Join appropriate rooms
    await socket.join(SOCKET_ROOMS.ALL);

    if (role === 'user') {
      await socket.join(SOCKET_ROOMS.MOBILE_USERS);
    } else if (role === 'screen') {
      await socket.join(SOCKET_ROOMS.SCREEN_DISPLAY);
    } else if (role === 'admin') {
      await socket.join(SOCKET_ROOMS.ADMIN);
    }

    // Get user's voted categories
    const votedCategories = await voteService.getUserVotedCategories(userId);

    logger.info({ socketId: socket.id, userId, userName, role }, 'User joined');

    // Broadcast user count update
    const userCount = await getUserCount();
    io.to(SOCKET_ROOMS.ALL).emit(SOCKET_EVENTS.CONNECTION_USERS_COUNT as any, userCount);

    callback({
      success: true,
      data: {
        sessionId: socket.id,
        serverTime: Date.now(),
        reconnected: false,
      },
    });
  } catch (error) {
    logger.error({ socketId: socket.id, error }, 'Join error');
    callback({
      success: false,
      error: 'INTERNAL_ERROR',
      message: 'Failed to join',
    });
  }
}

/**
 * Handle vote submission via WebSocket
 */
async function handleVoteSubmit(
  socket: GalaSocket,
  data: VoteSubmitPayload,
  callback: AckCallback<{ newCount: number }>
): Promise<void> {
  const userId = socket.data.userId;

  if (!userId) {
    callback({
      success: false,
      error: 'UNAUTHORIZED',
      message: 'Not authenticated',
    });
    return;
  }

  try {
    const result = await voteService.submitVote(
      userId,
      data.category as VoteCategory,
      data.candidateId,
      data.localId
    );

    if (!result.success) {
      callback({
        success: false,
        error: result.error as any,
        message: result.message,
      });
      return;
    }

    // Broadcast vote update to all clients
    io.to(SOCKET_ROOMS.ALL).emit(SOCKET_EVENTS.VOTE_UPDATED as any, {
      candidateId: data.candidateId,
      category: data.category,
      totalVotes: result.new_count!,
      delta: 1,
    });

    callback({
      success: true,
      data: {
        newCount: result.new_count!,
      },
    });
  } catch (error) {
    logger.error({ socketId: socket.id, userId, error }, 'Vote submit error');
    callback({
      success: false,
      error: 'INTERNAL_ERROR',
      message: 'Failed to submit vote',
    });
  }
}

/**
 * Handle sync request
 */
async function handleSyncRequest(socket: GalaSocket): Promise<void> {
  const userId = socket.data.userId;

  if (!userId) {
    return;
  }

  try {
    const votedCategories = await voteService.getUserVotedCategories(userId);

    socket.emit(SOCKET_EVENTS.SYNC_STATE as any, {
      votes: {}, // TODO: Include current vote counts
      userVotedCategories: votedCategories,
    });
  } catch (error) {
    logger.error({ socketId: socket.id, userId, error }, 'Sync request error');
  }
}

/**
 * Handle disconnect
 */
function handleDisconnect(socket: GalaSocket, reason: string): void {
  logger.info(
    {
      socketId: socket.id,
      userId: socket.data.userId,
      reason,
    },
    'Socket disconnected'
  );

  // Broadcast updated user count
  getUserCount().then((count) => {
    io.to(SOCKET_ROOMS.ALL).emit(SOCKET_EVENTS.CONNECTION_USERS_COUNT as any, count);
  });
}

/**
 * Get current connected user count
 */
async function getUserCount(): Promise<number> {
  const sockets = await io.in(SOCKET_ROOMS.MOBILE_USERS).fetchSockets();
  return sockets.length;
}

/**
 * Get Socket.io server instance
 */
export function getIO(): GalaServer {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
}
