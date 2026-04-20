/**
 * Shared in-memory user store.
 * Centralises auth accounts so both auth.js and employee.js can access them.
 */
const bcrypt = require('bcryptjs');

const users = new Map();

async function createUser({ id, did, username, password, role, name, organization, biometricHash }) {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = { id, did, username, passwordHash, role, name, organization, biometricHash };
  users.set(username, user);
  return user;
}

function getUser(username) {
  return users.get(username);
}

function hasUser(username) {
  return users.has(username);
}

module.exports = { users, createUser, getUser, hasUser };
