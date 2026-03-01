# Chess.com Clone

A real-time multiplayer chess game built with Node.js, Express, Socket.io, and chess.js.

## Features
- Real-time chess gameplay for two players
- Spectator mode for additional users
- Drag-and-drop UI for piece movement
- Game end detection (checkmate, stalemate, draw, resignation)
- Draw offer/accept/decline system
- Player labeling (Player 1 for White, Player 2 for Black)
- Board labeling (rows and columns)

## Planned Features
- Multiple simultaneous games (room-based system)

## Setup & Usage
1. **Install dependencies:**
	```sh
	npm install
	```
2. **Start the server:**
	```sh
	npm start
	```
3. **Open your browser:**
	Go to [http://localhost:3000](http://localhost:3000)

## How it Works
- The first two users to join become Player 1 (White) and Player 2 (Black).
- Additional users join as spectators and can watch the game in real time.
- Players can offer, accept, or decline draws, and resign from the game.
- The UI displays game results and player roles clearly.

## License
MIT
