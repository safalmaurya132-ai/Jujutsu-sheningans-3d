import { Peer } from 'peerjs';

export const PUBLIC_FFA_SERVER_ID = 'jjs3d-public-ffa-global-1';

export class MultiplayerManager {
  constructor(callbacks) {
    this.cb = callbacks; // { onStatus, onPeerJoin, onPeerLeave, onState, onAction, onModeSync }
    this.peer = null;
    this.isHost = false;
    this.isPublicServer = false;
    this.roomCode = '';
    this.connections = new Map(); // peerId -> DataConnection
    this.hostConn = null;
    this.connected = false;
    this._reconnectTimer = null;
  }

  generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  destroy() {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    this.connections.forEach((c) => { try { c.close(); } catch {} });
    this.connections.clear();
    if (this.hostConn) { try { this.hostConn.close(); } catch {} this.hostConn = null; }
    if (this.peer) { try { this.peer.destroy(); } catch {} this.peer = null; }
    this.connected = false;
    this.isHost = false;
    this.isPublicServer = false;
  }

  // Automatic Public Free-For-All Server:
  // Device 1 claims PUBLIC_FFA_SERVER_ID as host; Device 2+ sees 'unavailable-id' and auto-joins it!
  joinPublicServer(myChar) {
    this.destroy();
    this.isPublicServer = true;
    this.roomCode = 'PUBLIC';
    this.cb.onStatus('CONNECTING TO PUBLIC SERVER...', '#00e5ff');

    const tryHost = new Peer(PUBLIC_FFA_SERVER_ID, { debug: 0 });
    this.peer = tryHost;

    tryHost.on('open', () => {
      if (this.peer !== tryHost) return;
      this.isHost = true;
      this.connected = true;
      this.cb.onStatus('PUBLIC FFA • ONLINE (HOST)', '#38ef7d');
    });

    tryHost.on('connection', (conn) => {
      this._wireHostConnection(conn, () => 'public_ffa', () => myChar);
    });

    tryHost.on('error', (err) => {
      if (this.peer !== tryHost) return;
      if (err && err.type === 'unavailable-id') {
        // Another device is already hosting the Public FFA server -> join as player!
        try { tryHost.destroy(); } catch {}
        this._connectAsPublicGuest(myChar);
      } else {
        this.cb.onStatus('PUBLIC SERVER RETRYING...', '#ff7b00');
      }
    });
  }

  _connectAsPublicGuest(myChar) {
    this.isHost = false;
    this.isPublicServer = true;
    const guest = new Peer(undefined, { debug: 0 });
    this.peer = guest;

    guest.on('open', () => {
      if (this.peer !== guest) return;
      const conn = guest.connect(PUBLIC_FFA_SERVER_ID, { reliable: true });
      this.hostConn = conn;

      conn.on('open', () => {
        this.connected = true;
        this.cb.onStatus('PUBLIC FFA • CONNECTED', '#38ef7d');
        conn.send({ type: 'HELLO', char: myChar });
      });

      conn.on('data', (msg) => {
        if (msg.type === 'WELCOME') {
          this.cb.onPeerJoin(PUBLIC_FFA_SERVER_ID, msg.hostChar);
        } else if (msg.type === 'PEER_LEAVE') {
          this.cb.onPeerLeave(msg.peerId);
        } else if (msg.type === 'STATE') {
          this.cb.onState(msg.from || PUBLIC_FFA_SERVER_ID, msg);
        } else if (msg.type === 'ACTION') {
          this.cb.onAction(msg.from || PUBLIC_FFA_SERVER_ID, msg);
        }
      });

      conn.on('close', () => {
        this.connected = false;
        this.cb.onPeerLeave(PUBLIC_FFA_SERVER_ID);
        if (this.isPublicServer) {
          this.cb.onStatus('RECONNECTING PUBLIC SERVER...', '#ffd000');
          this._reconnectTimer = setTimeout(() => {
            if (this.isPublicServer) this.joinPublicServer(myChar);
          }, 700);
        }
      });
    });

    guest.on('error', () => {
      if (this.isPublicServer) {
        this.cb.onStatus('PUBLIC SERVER RETRYING...', '#ff7b00');
        this._reconnectTimer = setTimeout(() => {
          if (this.isPublicServer) this.joinPublicServer(myChar);
        }, 1200);
      }
    });
  }

  _wireHostConnection(conn, getModeFn, getCharFn) {
    conn.on('open', () => {
      this.connections.set(conn.peer, conn);
      conn.send({
        type: 'WELCOME',
        mode: getModeFn(),
        hostChar: getCharFn(),
        roomCode: this.roomCode
      });
      this.cb.onPeerJoin(conn.peer);
    });

    conn.on('data', (msg) => {
      if (msg.type === 'HELLO') {
        this.cb.onPeerJoin(conn.peer, msg.char || 'yuji');
      } else if (msg.type === 'STATE') {
        const relayed = { ...msg, from: conn.peer };
        this.cb.onState(conn.peer, relayed);
        this.broadcast(relayed, conn.peer);
      } else if (msg.type === 'ACTION') {
        const relayed = { ...msg, from: conn.peer };
        this.cb.onAction(conn.peer, relayed);
        this.broadcast(relayed, conn.peer);
      }
    });

    conn.on('close', () => {
      this.connections.delete(conn.peer);
      this.cb.onPeerLeave(conn.peer);
      this.broadcast({ type: 'PEER_LEAVE', peerId: conn.peer }, conn.peer);
    });
  }

  hostRoom(code, getModeFn, getCharFn) {
    this.destroy();
    this.roomCode = code.toUpperCase();
    this.isHost = true;
    const peerId = `jjs3d-${this.roomCode}`;

    this.cb.onStatus(`HOSTING: ${this.roomCode}...`, '#ffd000');
    this.peer = new Peer(peerId, { debug: 0 });

    this.peer.on('open', () => {
      this.connected = true;
      this.cb.onStatus(`ROOM LIVE: ${this.roomCode}`, '#38ef7d');
    });

    this.peer.on('connection', (conn) => {
      this._wireHostConnection(conn, getModeFn, getCharFn);
    });

    this.peer.on('error', (err) => {
      this.cb.onStatus(`MP OFFLINE (${err.type || 'NET'})`, '#ff7b00');
    });
  }

  joinRoom(code, myChar) {
    this.destroy();
    this.roomCode = code.trim().toUpperCase();
    this.isHost = false;
    const targetPeerId = `jjs3d-${this.roomCode}`;

    this.cb.onStatus(`JOINING ${this.roomCode}...`, '#00e5ff');
    this.peer = new Peer(undefined, { debug: 0 });

    this.peer.on('open', () => {
      const conn = this.peer.connect(targetPeerId, { reliable: true });
      this.hostConn = conn;

      conn.on('open', () => {
        this.connected = true;
        this.cb.onStatus(`CONNECTED: ${this.roomCode}`, '#38ef7d');
        conn.send({ type: 'HELLO', char: myChar });
      });

      conn.on('data', (msg) => {
        if (msg.type === 'WELCOME') {
          this.cb.onModeSync(msg.mode, msg.hostChar, msg.roomCode);
          this.cb.onPeerJoin(targetPeerId, msg.hostChar);
        } else if (msg.type === 'MODE_CHANGE') {
          this.cb.onModeSync(msg.mode, msg.hostChar, this.roomCode);
        } else if (msg.type === 'PEER_LEAVE') {
          this.cb.onPeerLeave(msg.peerId);
        } else if (msg.type === 'STATE') {
          this.cb.onState(msg.from || targetPeerId, msg);
        } else if (msg.type === 'ACTION') {
          this.cb.onAction(msg.from || targetPeerId, msg);
        }
      });

      conn.on('close', () => {
        this.connected = false;
        this.cb.onStatus('HOST DISCONNECTED', '#ff2a54');
        this.cb.onPeerLeave(targetPeerId);
      });
    });

    this.peer.on('error', () => {
      this.cb.onStatus('ROOM NOT FOUND', '#ff2a54');
    });
  }

  broadcast(msg, excludePeerId = null) {
    if (this.isHost) {
      const payload = { ...msg, from: msg.from || (this.isPublicServer ? PUBLIC_FFA_SERVER_ID : `jjs3d-${this.roomCode}`) };
      this.connections.forEach((conn, id) => {
        if (id !== excludePeerId && conn.open) conn.send(payload);
      });
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({ ...msg, from: this.peer ? this.peer.id : 'guest' });
    }
  }

  sendModeChange(mode, hostChar) {
    if (this.isHost && !this.isPublicServer) {
      this.broadcast({ type: 'MODE_CHANGE', mode, hostChar });
    }
  }
}
