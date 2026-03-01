const express = require('express');
const socket=require('socket.io');
const http=require('http');
const { Chess }=require('chess.js');
const path = require('path');
const { title } = require('process');

const app = express();
const server = http.createServer(app);

const io = socket(server);

// Room-based logic
const rooms = {}; // roomId: { chess, players: {white, black}, drawOffer }
let roomCounter = 1;

app.set('view engine', 'ejs');
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
    res.render('index',{title:'Chess Game'});
});

server.listen(3000, () => {
    console.log('Server is running on port 3000');
});

io.on('connection', (uniqueSocket) => {
    // Find or create a room with <2 players
    let assignedRoom = null;
    for (const [roomId, room] of Object.entries(rooms)) {
        const p = room.players;
        if ((!p.white || !p.black)) {
            assignedRoom = roomId;
            break;
        }
    }
    if (!assignedRoom) {
        assignedRoom = `room${roomCounter++}`;
        rooms[assignedRoom] = {
            chess: new Chess(),
            players: {},
            drawOffer: null
        };
    }
    uniqueSocket.join(assignedRoom);
    uniqueSocket.roomId = assignedRoom;
    const room = rooms[assignedRoom];


    // Assign player role
    if (!room.players.white) {
        room.players.white = uniqueSocket.id;
        uniqueSocket.emit('playerRole', 'w');
    } else if (!room.players.black) {
        room.players.black = uniqueSocket.id;
        uniqueSocket.emit('playerRole', 'b');
    } else {
        uniqueSocket.emit('spectatorRole');
    }

    // Send room number to client
    uniqueSocket.emit('roomNumber', assignedRoom);

    // Send initial board state
    uniqueSocket.emit('boardState', room.chess.fen());

    uniqueSocket.on('disconnect', () => {
        if (room.players.white === uniqueSocket.id) {
            delete room.players.white;
        } else if (room.players.black === uniqueSocket.id) {
            delete room.players.black;
        }
        // Clean up empty rooms
        if (!room.players.white && !room.players.black) {
            delete rooms[assignedRoom];
        }
        console.log('A user disconnected: ' + uniqueSocket.id);
    });

    uniqueSocket.on('move', (move) => {
        const chess = room.chess;
        try {
            if(chess.turn()==='w' && uniqueSocket.id !== room.players.white) return;
            if(chess.turn()==='b' && uniqueSocket.id !== room.players.black) return;

            const result = chess.move(move);
            if(result){
                // Broadcast only to this room
                io.to(assignedRoom).emit('move', move);
                io.to(assignedRoom).emit('boardState', chess.fen());

                // Check for all game end conditions
                if (chess.isCheckmate()) {
                    const winner = chess.turn() === 'w' ? 'Black' : 'White';
                    io.to(assignedRoom).emit('gameOver', { result: 'checkmate', winner });
                } else if (chess.isStalemate()) {
                    io.to(assignedRoom).emit('gameOver', { result: 'stalemate' });
                } else if (chess.isInsufficientMaterial()) {
                    io.to(assignedRoom).emit('gameOver', { result: 'insufficient_material' });
                } else if (chess.isThreefoldRepetition()) {
                    io.to(assignedRoom).emit('gameOver', { result: 'threefold_repetition' });
                } else if (chess.isDraw()) {
                    io.to(assignedRoom).emit('gameOver', { result: 'draw' });
                }
            } else {
                uniqueSocket.emit('invalidMove', move);
            }
        } catch (err) {
            uniqueSocket.emit('invalidMove', move);
        }
    });

    // Resignation
    uniqueSocket.on('resign', () => {
        let winner = null;
        if (uniqueSocket.id === room.players.white) winner = 'Black';
        else if (uniqueSocket.id === room.players.black) winner = 'White';
        if (winner) {
            io.to(assignedRoom).emit('gameOver', { result: 'resignation', winner });
        }
    });

    // Draw offer logic (per room)
    uniqueSocket.on('offerDraw', () => {
        if (room.drawOffer || !room.players.white || !room.players.black) return;
        let toSocket = null;
        if (uniqueSocket.id === room.players.white) toSocket = room.players.black;
        else if (uniqueSocket.id === room.players.black) toSocket = room.players.white;
        if (toSocket) {
            room.drawOffer = { from: uniqueSocket.id, to: toSocket };
            io.to(toSocket).emit('drawOffer');
        }
    });

    uniqueSocket.on('acceptDraw', () => {
        if (room.drawOffer && uniqueSocket.id === room.drawOffer.to) {
            io.to(assignedRoom).emit('gameOver', { result: 'draw_agreed' });
            room.drawOffer = null;
        }
    });

    uniqueSocket.on('declineDraw', () => {
        if (room.drawOffer && uniqueSocket.id === room.drawOffer.to) {
            io.to(room.drawOffer.from).emit('drawDeclined');
            room.drawOffer = null;
        }
    });
});