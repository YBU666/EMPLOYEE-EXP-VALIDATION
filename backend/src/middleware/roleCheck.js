/**
 * Role-based access control middleware factory.
 * Usage: roleCheck('admin', 'employer')
 */
const roleCheck = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !req.user.role) {
    return res.status(403).json({ error: 'No role assigned' });
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      error: `Access denied. Required role(s): ${allowedRoles.join(', ')}`,
    });
  }
  next();
};

module.exports = { roleCheck };
