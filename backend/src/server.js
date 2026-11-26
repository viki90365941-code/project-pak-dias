require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const { createApp } = require('./app');
const { attachSocket } = require('./socket');

if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) {
  console.error('JWT_SECRET dan DATABASE_URL wajib diisi di file .env');
  process.exit(1);
}
const server = http.createServer(createApp());
const io = new Server(server, { cors: { origin: process.env.CORS_ORIGIN === '*' || !process.env.CORS_ORIGIN ? true : process.env.CORS_ORIGIN.split(',') } });
attachSocket(io);

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Oedien Sovista API berjalan di port ${port}`));
