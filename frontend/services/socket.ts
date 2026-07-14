import { io, Socket } from 'socket.io-client';
import { appEvents } from '../utils/EventEmitter';

let socket: Socket | null = null;

export const getSocket = (): Socket | null => socket;

/**
 * Connect to backend Socket.io server.
 * All incoming messages are broadcast via appEvents so any screen
 * can subscribe without prop-drilling callbacks.
 */
export const connectSocket = (token: string, backendUrl: string): Socket => {
  if (socket) {
    socket.disconnect();
  }

  socket = io(backendUrl, {
    auth: { token },
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 10,
  });

  socket.on('connect', () => {
    console.log('[Socket] Connected:', socket?.id);
  });

  socket.on('receive_message', (message: any) => {
    // Broadcast to all in-app subscribers (e.g., ChatRoomScreen, App.tsx)
    appEvents.emit('new_message', message);
  });

  socket.on('user_status', (data: { userId: string; status: 'online' | 'offline' }) => {
    appEvents.emit('user_status', data);
  });

  socket.on('disconnect', (reason) => {
    console.log('[Socket] Disconnected:', reason);
  });

  socket.on('connect_error', (err) => {
    console.error('[Socket] Connection error:', err.message);
  });

  return socket;
};

/**
 * Send a message. Returns the server-saved message with _id and createdAt.
 */
export const sendSocketMessage = (recipientId: string, content: string): Promise<any> => {
  return new Promise((resolve, reject) => {
    if (!socket || !socket.connected) {
      return reject(new Error('Not connected to server'));
    }
    socket.emit('send_message', { recipientId, content }, (response: any) => {
      if (response?.success) {
        resolve(response.message);
      } else {
        reject(new Error(response?.error || 'Failed to send message'));
      }
    });
  });
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
