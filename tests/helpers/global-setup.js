// Runs once before all tests: makes sure the test database schema exists and is empty.
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

module.exports = async () => {
  const client = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await client.connect();
  const schema = fs.readFileSync(path.join(__dirname, '..', '..', 'db', 'schema.sql'), 'utf8');
  await client.query(schema);
  await client.query('TRUNCATE tasks, users RESTART IDENTITY CASCADE');
  await client.end();
};
