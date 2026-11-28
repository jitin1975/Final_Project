require('dotenv').config();
const app = require('./app');
const { initDb } = require('./db');

const PORT = process.env.PORT || 5001;

initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`TaskFlow API listening on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to initialise database:', err.message);
    process.exit(1);
  });
