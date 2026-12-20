import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
const SocketContext = createContext(undefined);

/**
 * Provider: SocketProvider
 * Purpose: Manages authoritative Socket.io connection, user room registration (`user:<id>`),
 *          and real-time `new_blood_alert` notifications.
 */
export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [incomingAlerts, setIncomingAlerts] = useState([]);
  useEffect(() => {
    const s = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    s.on('connect', () => {
      setConnected(true);
      if (user?.id) {
        s.emit('join_user_room', user.id);
      }
    });
    s.on('disconnect', () => {
      setConnected(false);
    });
    s.on('new_blood_alert', (payload) => {
      setIncomingAlerts((prev) => {
        if (prev.some((a) => a.request.id === payload.request.id)) return prev;
        return [
          {
            id: `alert-${payload.request.id}-${Date.now()}`,
            request: payload.request,
            distanceKm: payload.distanceKm,
            alertReason: payload.alertReason,
            receivedAt: new Date().toISOString(),
          },
          ...prev,
        ];
      });
    });
    s.on('feed_request_updated', (updated) => {
      if (updated.status !== 'ACTIVE') {
        setIncomingAlerts((prev) => prev.filter((a) => a.request.id !== updated.id));
      }
    });
    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, []);
  useEffect(() => {
    if (socket && connected && user?.id) {
      socket.emit('join_user_room', user.id);
    }
  }, [socket, connected, user?.id]);
  const dismissAlert = (id) => {
    setIncomingAlerts((prev) => prev.filter((a) => a.id !== id));
  };
  return (
    <SocketContext.Provider value={{ socket, connected, incomingAlerts, dismissAlert }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
