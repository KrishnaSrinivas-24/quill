const mongoose = require('mongoose');
const { AppError } = require('../utils/AppError');

// A malformed id would make Mongoose throw a CastError (500). Reject it up front with a clear 400.
const validateId = (param = 'id') => (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params[param]) || !/^[a-f\d]{24}$/i.test(req.params[param])) {
    return next(new AppError(400, 'INVALID_ID', `"${req.params[param]}" is not a valid id`));
  }
  return next();
};

module.exports = { validateId };
