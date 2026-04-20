const { validationResult } = require('express-validator');

/**
 * Express-validator error handler middleware.
 * Place after express-validator chain in route definitions.
 */
const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

module.exports = { handleValidation };
