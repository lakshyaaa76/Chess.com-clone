const socket = io();
// Listen for room number from server
socket.on('roomNumber', (roomId) => {
    const roomDiv = document.getElementById('roomNumber');
    if (roomDiv) {
        roomDiv.innerText = `Room: ${roomId}`;
    }
});
// Set player labels based on role
function updatePlayerLabels() {
    const p1 = document.getElementById('player1Label');
    const p2 = document.getElementById('player2Label');
    if (!p1 || !p2) return;
    if (playerRole === 'w') {
        p1.classList.add('underline');
        p2.classList.remove('underline');
    } else if (playerRole === 'b') {
        p2.classList.add('underline');
        p1.classList.remove('underline');
    } else {
        p1.classList.remove('underline');
        p2.classList.remove('underline');
    }
}
const chess = new Chess();
let gameOver = false;
const boardElement = document.querySelector('.chessboard');

let draggedPiece = null;
let sourceSquare = null;
let playerRole = null;

const renderboard = () => {
    const board = chess.board();
    boardElement.innerHTML = '';

    // Render board squares and pieces
    board.forEach((row, rowindex) => {
        row.forEach((square, squareindex) => {
            const squareElement = document.createElement('div');
            squareElement.classList.add(
                'square',
                (rowindex + squareindex) % 2 === 0 ? 'light' : 'dark'
            );

            squareElement.dataset.row = rowindex;
            squareElement.dataset.col = squareindex;

            if (square) {
                const pieceElement = document.createElement('div');
                pieceElement.classList.add(
                    'piece',
                    square.color === 'w' ? 'white' : 'black'
                );
                pieceElement.innerText = getPieceUnicode(square);
                pieceElement.draggable = playerRole === square.color && !gameOver;

                pieceElement.addEventListener('dragstart', (e) => {
                    if (pieceElement.draggable && !gameOver) {
                        draggedPiece = square;
                        sourceSquare = { row: rowindex, col: squareindex };
                        e.dataTransfer.setData('text/plain', '');
                    }
                });

                pieceElement.addEventListener('dragend', () => {
                    draggedPiece = null;
                    sourceSquare = null;
                });

                squareElement.appendChild(pieceElement);
            }

            squareElement.addEventListener('dragover', (e) => {
                if (!gameOver) e.preventDefault();
            });

            squareElement.addEventListener('drop', (e) => {
                e.preventDefault();
                if (draggedPiece && !gameOver) {
                    const targetSquare = {
                        row: parseInt(squareElement.dataset.row),
                        col: parseInt(squareElement.dataset.col)
                    };
                    handleMove(sourceSquare, targetSquare);
                }
            });

            boardElement.appendChild(squareElement);
        });
    });

    if(playerRole==="b")
    {
        boardElement.classList.add('flipped');
    }
    else
    {
        boardElement.classList.remove('flipped');
    }

    // Render board labels (numbers and letters)
    const labelsContainer = document.getElementById('board-labels');
    if (labelsContainer) {
        labelsContainer.innerHTML = '';
        // Column letters (a-h) and row numbers (1-8), flip for black
        for (let i = 0; i < 8; i++) {
            const colLabel = document.createElement('div');
            let colChar = String.fromCharCode(97 + i);
            colLabel.className = 'absolute text-xs text-white opacity-80';
            colLabel.style.left = `${(i + 0.5) * 12.5}%`;
            colLabel.style.bottom = '-18px';
            colLabel.style.transform = 'translateX(-50%)';
            if (playerRole === 'b') {
                colChar = String.fromCharCode(97 + (7 - i));
            }
            colLabel.innerText = colChar;
            labelsContainer.appendChild(colLabel);
        }
        for (let i = 0; i < 8; i++) {
            const rowLabel = document.createElement('div');
            let rowNum = `${8 - i}`;
            rowLabel.className = 'absolute text-xs text-white opacity-80';
            rowLabel.style.left = '-18px';
            rowLabel.style.top = `${(i + 0.5) * 12.5}%`;
            rowLabel.style.transform = 'translateY(-50%)';
            if (playerRole === 'b') {
                rowNum = `${i + 1}`;
            }
            rowLabel.innerText = rowNum;
            labelsContainer.appendChild(rowLabel);
        }
        labelsContainer.style.transform = '';
    }
};

const handleMove = (source,target) => {
    if (gameOver) return;
    const move = {
        from: `${String.fromCharCode(97 + source.col)}${8 - source.row}`,
        to: `${String.fromCharCode(97 + target.col)}${8 - target.row}`,
        promotion: 'q'
    };
    socket.emit('move', move);
};

// Resign and Draw Offer
document.getElementById('resignBtn').onclick = () => {
    if (gameOver) return;
    socket.emit('resign');
};
document.getElementById('offerDrawBtn').onclick = () => {
    if (gameOver) return;
    socket.emit('offerDraw');
};

// Draw offer modal logic
const drawOfferModal = document.getElementById('drawOfferModal');
const acceptDrawBtn = document.getElementById('acceptDrawBtn');
const declineDrawBtn = document.getElementById('declineDrawBtn');
const drawDeclinedToast = document.getElementById('drawDeclinedToast');

if (acceptDrawBtn && declineDrawBtn) {
    acceptDrawBtn.onclick = () => {
        socket.emit('acceptDraw');
        drawOfferModal.classList.add('hidden');
    };
    declineDrawBtn.onclick = () => {
        socket.emit('declineDraw');
        drawOfferModal.classList.add('hidden');
    };
}

// Show draw offer modal when received
socket.on('drawOffer', () => {
    if (!gameOver && drawOfferModal) {
        drawOfferModal.classList.remove('hidden');
    }
});

// Show toast if draw offer declined
socket.on('drawDeclined', () => {
    if (drawDeclinedToast) {
        drawDeclinedToast.classList.remove('hidden');
        setTimeout(() => drawDeclinedToast.classList.add('hidden'), 2000);
    }
});
// Game Over Modal
const showGameOver = (title, message) => {
    document.getElementById('gameOverTitle').innerText = title;
    document.getElementById('gameOverMessage').innerText = message;
    document.getElementById('gameOverModal').classList.remove('hidden');
    gameOver = true;
};

socket.on('gameOver', (data) => {
    gameOver = true;
    let title = 'Game Over';
    let message = '';
    switch(data.result) {
        case 'checkmate':
            title = 'Checkmate!';
            message = `${data.winner} wins by checkmate.`;
            break;
        case 'stalemate':
            title = 'Stalemate';
            message = 'Draw by stalemate.';
            break;
        case 'insufficient_material':
            title = 'Draw';
            message = 'Draw by insufficient material.';
            break;
        case 'threefold_repetition':
            title = 'Draw';
            message = 'Draw by threefold repetition.';
            break;
        case 'draw':
            title = 'Draw';
            message = 'Draw by the fifty-move rule or other draw condition.';
            break;
        case 'resignation':
            title = 'Resignation';
            message = `${data.winner} wins by resignation.`;
            break;
        case 'draw_agreed':
            title = 'Draw';
            message = 'Draw by agreement.';
            break;
        default:
            message = 'Game ended.';
    }
    showGameOver(title, message);
});

const getPieceUnicode = (piece) => {
    const unicodePieces = {
        w: { p: "♙", r: "♖", n: "♘", b: "♗", q: "♕", k: "♔" },
        b: { p: "♟", r: "♜", n: "♞", b: "♝", q: "♛", k: "♚" }
    };
    return unicodePieces[piece.color][piece.type] || '';
};

socket.on('playerRole', (role) => {
    playerRole = role;
    renderboard();
    updatePlayerLabels();
            socket.on('drawDeclined', () => {
                if (drawDeclinedToast) {
                    drawDeclinedToast.innerText = 'Draw offer declined.';
                    drawDeclinedToast.classList.remove('hidden');
                    setTimeout(() => drawDeclinedToast.classList.add('hidden'), 2000);
                }
            });
});

socket.on('spectatorRole', () => {
    playerRole = null;
    renderboard();
    updatePlayerLabels();
});

socket.on('boardState', (fen) => {
    chess.load(fen);
    renderboard();
});

socket.on('move', (move) => {
    chess.move(move);
    renderboard();
});

renderboard();