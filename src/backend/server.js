const express = require('express');
const cors = require('cors');
const path = require('path');
const testcasesRouter = require('./routes/testcases');
const foldersRouter = require('./routes/folders');

function createServer() {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'frontend')));

  app.use('/api/testcases', testcasesRouter);
  app.use('/api/folders', foldersRouter);

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}

if (require.main === module) {
  const app = createServer();
  const PORT = process.env.PORT || 3456;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = { createServer };
