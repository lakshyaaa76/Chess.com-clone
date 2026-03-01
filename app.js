const express = require('express');
const socket=require('socket.io');
const http=require('http');
const { Chess }=require('chess.js');
const path = require('path');
const { title } = require('process');

const app = express();
const server = http.createServer(app);

const io = socket(server);

const chess = new Chess();
let players = {};
let currentPlayer="W";

app.set('view engine', 'ejs');
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
    res.render('index',{title:'Chess Game'});
});

server.listen(3000, () => {
    console.log('Server is running on port 3000');
});

io.on('connection', (uniqueSocket) => {
    console.log('A user connected: ' + uniqueSocket.id);
    if(!players.white){
        players.white=uniqueSocket.id;
        uniqueSocket.emit('playerRole', 'w');
    } else if(!players.black){
        players.black=uniqueSocket.id;
        uniqueSocket.emit('playerRole', 'b');
    }
    else
    {
        uniqueSocket.emit('spectatorRole');
    }

    uniqueSocket.on('disconnect', () => {
        if(uniqueSocket.id === players.white){
            delete players.white;
        } else if(uniqueSocket.id === players.black){
            delete players.black;
        }
        console.log('A user disconnected: ' + uniqueSocket.id);
    });

    uniqueSocket.on('move', (move) => {
        try {
            if(chess.turn()==='w' && uniqueSocket.id !== players.white) return;
            if(chess.turn()==='b' && uniqueSocket.id !== players.black) return;

            const result = chess.move(move);
            if(result){
                currentPlayer=chess.turn();
                io.emit('move', move);
                io.emit('boardState', chess.fen());

                // Check for all game end conditions
                if (chess.isCheckmate()) {
                    const winner = chess.turn() === 'w' ? 'Black' : 'White';
                    io.emit('gameOver', { result: 'checkmate', winner });
                } else if (chess.isStalemate()) {
                    io.emit('gameOver', { result: 'stalemate' });
                } else if (chess.isInsufficientMaterial()) {
                    io.emit('gameOver', { result: 'insufficient_material' });
                } else if (chess.isThreefoldRepetition()) {
                    io.emit('gameOver', { result: 'threefold_repetition' });
                } else if (chess.isDraw()) {
                    // Covers fifty-move rule and other draws
                    io.emit('gameOver', { result: 'draw' });
                }
            } else {
                console.log('Invalid move: ' + move);
                uniqueSocket.emit('invalidMove', move);
            }
        } catch (err) {
            console.log(err);
            uniqueSocket.emit('invalidMove', move);
        }
    });

    // Resignation
    uniqueSocket.on('resign', () => {
        let winner = null;
        if (uniqueSocket.id === players.white) winner = 'Black';
        else if (uniqueSocket.id === players.black) winner = 'White';
        if (winner) {
            io.emit('gameOver', { result: 'resignation', winner });
        }
    });

    // Draw offer logic
    let drawOffer = null; // {from: socket.id, to: socket.id}
    uniqueSocket.on('offerDraw', () => {
        if (drawOffer || !players.white || !players.black) return;
        let toSocket = null;
        if (uniqueSocket.id === players.white) toSocket = players.black;
        else if (uniqueSocket.id === players.black) toSocket = players.white;
        if (toSocket) {
            drawOffer = { from: uniqueSocket.id, to: toSocket };
            io.to(toSocket).emit('drawOffer');
        }
    });

    uniqueSocket.on('acceptDraw', () => {
        if (drawOffer && uniqueSocket.id === drawOffer.to) {
            io.emit('gameOver', { result: 'draw_agreed' });
            drawOffer = null;
        }
    });

    uniqueSocket.on('declineDraw', () => {
        if (drawOffer && uniqueSocket.id === drawOffer.to) {
            io.to(drawOffer.from).emit('drawDeclined');
            drawOffer = null;
        }
    });
    });